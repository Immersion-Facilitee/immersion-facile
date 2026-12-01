import {
  type AbsoluteUrl,
  type AgencyDto,
  AgencyDtoBuilder,
  type BeneficiaryRepresentative,
  ConnectedUserBuilder,
  type ConventionDto,
  ConventionDtoBuilder,
  type EmailNotification,
  type Signatory,
} from "shared";
import { toAgencyWithRights } from "../../../../utils/agency";
import { makeEmailHash } from "../../../../utils/jwt";
import { fakeGenerateOtpLinkUrlFn } from "../../../../utils/jwtTestHelper";
import { expectEmailSignatoryConfirmationSignatureRequestMatchingConvention } from "../../../core/notifications/adapters/InMemoryNotificationRepository";
import {
  makeSaveNotificationAndRelatedEvent,
  type WithNotificationIdAndKind,
} from "../../../core/notifications/helpers/Notification";
import { CustomTimeGateway } from "../../../core/time-gateway/adapters/CustomTimeGateway";
import {
  createInMemoryUow,
  type InMemoryUnitOfWork,
} from "../../../core/unit-of-work/adapters/createInMemoryUow";
import { InMemoryUowPerformer } from "../../../core/unit-of-work/adapters/InMemoryUowPerformer";
import { UuidV4Generator } from "../../../core/uuid-generator/adapters/UuidGeneratorImplementations";
import {
  makeNotifySignatoriesThatConventionSubmittedNeedsSignature,
  type NotifySignatoriesThatConventionSubmittedNeedsSignature,
} from "./NotifySignatoriesThatConventionSubmittedNeedsSignature";

describe("NotifySignatoriesThatConventionSubmittedNeedsSignature", () => {
  const now = new Date("2024-10-04T10:00:00.000Z");
  const agency: AgencyDto = new AgencyDtoBuilder().build();
  const counsellor = new ConnectedUserBuilder()
    .withId("counsellor")
    .withEmail("counsellor@mail.com")
    .buildUser();
  const validator = new ConnectedUserBuilder()
    .withId("validator")
    .withEmail("validator@mail.com")
    .buildUser();
  const beneficiaryRepresentative: BeneficiaryRepresentative = {
    firstName: "Tom",
    lastName: "Cruise",
    phone: "+33665454271",
    role: "beneficiary-representative",
    email: "beneficiary@representative.fr",
  };
  const validConvention: ConventionDto = new ConventionDtoBuilder()
    .withBeneficiaryRepresentative(beneficiaryRepresentative)
    .withAgencyId(agency.id)
    .build();

  let uow: InMemoryUnitOfWork;
  let useCase: NotifySignatoriesThatConventionSubmittedNeedsSignature;

  beforeEach(() => {
    uow = createInMemoryUow();
    const timeGateway = new CustomTimeGateway(now);
    useCase = makeNotifySignatoriesThatConventionSubmittedNeedsSignature({
      uowPerformer: new InMemoryUowPerformer(uow),
      deps: {
        saveNotificationAndRelatedEvent: makeSaveNotificationAndRelatedEvent(
          new UuidV4Generator(),
          timeGateway,
        ),
        generateOtpLinkUrl: fakeGenerateOtpLinkUrlFn,
        timeGateway,
      },
    });
    uow.userRepository.users = [counsellor, validator];
    uow.agencyRepository.agencies = [
      toAgencyWithRights(agency, {
        [counsellor.id]: { isNotifiedByEmail: false, roles: ["counsellor"] },
        [validator.id]: { isNotifiedByEmail: false, roles: ["validator"] },
      }),
    ];
  });

  it("Sends confirmation email to all signatories", async () => {
    await useCase.execute({ convention: validConvention });

    const emailNotifications = uow.notificationRepository.notifications.filter(
      (notification): notification is EmailNotification =>
        notification.kind === "email",
    );

    expect(uow.outboxRepository.events.map(({ payload }) => payload)).toEqual(
      emailNotifications.map(
        ({ id }): WithNotificationIdAndKind => ({ id, kind: "email" }),
      ),
    );
    expect(emailNotifications).toHaveLength(3);

    expectEmailSignatoryConfirmationSignatureRequestMatchingConvention({
      templatedEmail: emailNotifications[0].templatedContent,
      convention: validConvention,
      signatory: validConvention.signatories.beneficiary,
      recipient: validConvention.signatories.beneficiary.email,
      agency,
      conventionSignatureLink: makeExpectedSignatureLink(
        validConvention,
        validConvention.signatories.beneficiary,
      ),
    });
    expectEmailSignatoryConfirmationSignatureRequestMatchingConvention({
      templatedEmail: emailNotifications[1].templatedContent,
      convention: validConvention,
      signatory: validConvention.signatories.establishmentRepresentative,
      recipient: validConvention.signatories.establishmentRepresentative.email,
      agency,
      conventionSignatureLink: makeExpectedSignatureLink(
        validConvention,
        validConvention.signatories.establishmentRepresentative,
      ),
    });
    expectEmailSignatoryConfirmationSignatureRequestMatchingConvention({
      templatedEmail: emailNotifications[2].templatedContent,
      convention: validConvention,
      signatory: beneficiaryRepresentative,
      recipient: beneficiaryRepresentative.email,
      agency,
      conventionSignatureLink: makeExpectedSignatureLink(
        validConvention,
        beneficiaryRepresentative,
      ),
    });
  });

  it("sends confirmation email with renewed and signatoryEmail when the convention is a renewal", async () => {
    const originalConventionId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const renewedConvention = new ConventionDtoBuilder(validConvention)
      .withRenewed({
        from: originalConventionId,
        justification: "Le bénéficiaire souhaite prolonger l'immersion",
      })
      .build();

    await useCase.execute({ convention: renewedConvention });

    const emailNotifications = uow.notificationRepository.notifications.filter(
      (notification): notification is EmailNotification =>
        notification.kind === "email",
    );

    expect(emailNotifications).toHaveLength(3);

    expectEmailSignatoryConfirmationSignatureRequestMatchingConvention({
      templatedEmail: emailNotifications[0].templatedContent,
      convention: renewedConvention,
      signatory: renewedConvention.signatories.beneficiary,
      recipient: renewedConvention.signatories.beneficiary.email,
      agency,
      conventionSignatureLink: makeExpectedSignatureLink(
        renewedConvention,
        renewedConvention.signatories.beneficiary,
      ),
    });
    expectEmailSignatoryConfirmationSignatureRequestMatchingConvention({
      templatedEmail: emailNotifications[1].templatedContent,
      convention: renewedConvention,
      signatory: renewedConvention.signatories.establishmentRepresentative,
      recipient:
        renewedConvention.signatories.establishmentRepresentative.email,
      agency,
      conventionSignatureLink: makeExpectedSignatureLink(
        renewedConvention,
        renewedConvention.signatories.establishmentRepresentative,
      ),
    });
    expectEmailSignatoryConfirmationSignatureRequestMatchingConvention({
      templatedEmail: emailNotifications[2].templatedContent,
      convention: renewedConvention,
      signatory: beneficiaryRepresentative,
      recipient: beneficiaryRepresentative.email,
      agency,
      conventionSignatureLink: makeExpectedSignatureLink(
        renewedConvention,
        beneficiaryRepresentative,
      ),
    });
  });

  const makeExpectedSignatureLink = (
    convention: ConventionDto,
    signatory: Signatory,
  ): AbsoluteUrl =>
    fakeGenerateOtpLinkUrlFn({
      purpose: "manageConvention",
      subject: {
        conventionId: convention.id,
        role: signatory.role,
        emailHash: makeEmailHash(signatory.email),
      },
      now,
    });
});
