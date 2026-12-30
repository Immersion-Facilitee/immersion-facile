import { fr } from "@codegouvfr/react-dsfr";
import Accordion from "@codegouvfr/react-dsfr/Accordion";
import { Alert } from "@codegouvfr/react-dsfr/Alert";
import Badge from "@codegouvfr/react-dsfr/Badge";
import { Button } from "@codegouvfr/react-dsfr/Button";
import Input from "@codegouvfr/react-dsfr/Input";
import RadioButtons from "@codegouvfr/react-dsfr/RadioButtons";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  type Dispatch,
  type ElementRef,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AccordionLabel,
  ConventionFormLayout,
  ConventionFormSidebar,
  Loader,
  useScrollTo,
} from "react-design-system";
import { FormProvider, type SubmitHandler, useForm } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import {
  type AgencyOption,
  addressDtoToString,
  type ConventionFormInitialValues,
  type ConventionPresentation,
  type ConventionReadDto,
  type ConventionTemplate,
  type ConventionTemplateId,
  type CreateConventionPresentationInitialValues,
  conventionPresentationFromConventionDraft,
  conventionSchema,
  type DepartmentCode,
  defaultCountryCode,
  distinguishAgencyRights,
  domElementIds,
  type ExcludeFromExisting,
  errors as errorMessage,
  establishmentFormOfferSchema,
  frontRoutes,
  type InternshipKind,
  isAllAgencyKinds,
  isBeneficiaryMinor,
  isConventionTemplateFromRoute,
  isCreateConventionPresentationInitialValues,
  isEstablishmentTutorIsEstablishmentRepresentative,
  isRemotableWorkMode,
  keys,
  makeConventionPresentationFromConventionTemplate,
  makeConventionPresentationSchemaWithNormalizedInput,
  makeConventionTemplatePresentationFromConventionTemplate,
  makeEmptyConventionInitialValues,
  makeEmptyLastReminders,
  makeListAgencyOptionsKindFilter,
  remoteWorkModeLabels,
  remoteWorkModes,
  replaceEmptyValuesByUndefinedFromObject,
  toConventionTemplate,
  type UserWithRights,
  undefinedIfEmptyString,
  type WithFirstNameAndLastName,
} from "shared";
import { AddressAutocompleteWithCountrySelect } from "src/app/components/forms/autocomplete/AddressAutocompleteWithCountrySelect";
import {
  AgencySelector,
  departmentOptions,
} from "src/app/components/forms/commons/AgencySelector";
import {
  type ConventionFormMode,
  creationFormModes,
} from "src/app/components/forms/convention/ConventionFormWrapper";
import { BeneficiaryFormSection } from "src/app/components/forms/convention/sections/beneficiary/BeneficiaryFormSection";
import { EstablishmentFormSection } from "src/app/components/forms/convention/sections/establishment/EstablishmentFormSection";
import { ImmersionDetailsSection } from "src/app/components/forms/convention/sections/immersion-details/ImmersionDetailsSection";
import { ScheduleSection } from "src/app/components/forms/convention/sections/schedule/ScheduleSection";
import {
  formConventionFieldsLabels,
  makeFormUiSections,
  sidebarStepContent,
} from "src/app/contents/forms/convention/formConvention";
import { useConventionTexts } from "src/app/contents/forms/convention/textSetup";
import { useGetAcquisitionParams } from "src/app/hooks/acquisition.hooks";
import { useFeedbackTopic } from "src/app/hooks/feedback.hooks";
import {
  displayReadableError,
  getFormContents,
  makeFieldError,
} from "src/app/hooks/formContents.hooks";
import { useAppSelector } from "src/app/hooks/reduxHooks";
import { useConventionRoute } from "src/app/routes/routes.hooks";
import { outOfReduxDependencies } from "src/config/dependencies";
import { agenciesSelectors } from "src/core-logic/domain/agencies/agencies.selectors";
import { agenciesSlice } from "src/core-logic/domain/agencies/agencies.slice";
import { appellationSlice } from "src/core-logic/domain/appellation/appellation.slice";
import { authSelectors } from "src/core-logic/domain/auth/auth.selectors";
import { connectedUserSelectors } from "src/core-logic/domain/connected-user/connectedUser.selectors";
import { conventionSelectors } from "src/core-logic/domain/convention/convention.selectors";
import {
  conventionSlice,
  type NumberOfSteps,
} from "src/core-logic/domain/convention/convention.slice";
import { conventionDraftSelectors } from "src/core-logic/domain/convention/convention-draft/conventionDraft.selectors";
import { conventionTemplateSelectors } from "src/core-logic/domain/convention-template/conventionTemplate.selectors";
import { conventionTemplateSlice } from "src/core-logic/domain/convention-template/conventionTemplate.slice";
import { geocodingSlice } from "src/core-logic/domain/geocoding/geocoding.slice";
import { siretSelectors } from "src/core-logic/domain/siret/siret.selectors";
import { siretSlice } from "src/core-logic/domain/siret/siret.slice";
import { useStyles } from "tss-react/dsfr";
import { ConventionErrorSummary } from "./error-summary/ConventionErrorSummary";
import { useConventionErrorSummary } from "./error-summary/useConventionErrorSummary";
import { ShareConventionDraft } from "./ShareConventionDraft";

export type ConventionEmailValidationRole =
  | "Bénéficiaire"
  | "Responsable d'entreprise"
  | "Tuteur de l'entreprise"
  | "Représentant légal du bénéficiaire"
  | "Employeur actuel du bénéficiaire";

export type EmailValidationErrorsState = Partial<
  Record<ConventionEmailValidationRole, ReactNode>
>;

export type SetEmailValidationErrorsState = Dispatch<
  SetStateAction<EmailValidationErrorsState>
>;

type StepSeverity = "error" | "success" | "info";

type ConventionRouteParams = Pick<
  CreateConventionPresentationInitialValues,
  | "agencyId"
  | "agencyDepartment"
  | "agencyKind"
  | "siret"
  | "immersionAddress"
  | "immersionAppellation"
>;
type ConventionParamKey = keyof ConventionRouteParams;

const isAgencyUser = (user: UserWithRights): boolean => {
  if (!user.agencyRights.length) return false;
  if (user.isBackofficeAdmin) return false;
  const { activeAgencyRights } = distinguishAgencyRights(user.agencyRights);
  return activeAgencyRights.length > 0;
};

export const ConventionForm = ({
  mode,
  internshipKind,
  fromConventionTemplateId,
}: {
  internshipKind: InternshipKind;
  mode: ConventionFormMode;
  fromConventionTemplateId?: ConventionTemplateId;
}) => {
  const route = useConventionRoute();
  const dispatch = useDispatch();
  const fetchedConvention = useAppSelector(conventionSelectors.convention);
  const fetchedConventionDraft = useAppSelector(
    conventionDraftSelectors.conventionDraft,
  );
  const fetchedConventionTemplate = useAppSelector(
    conventionTemplateSelectors.getConventionTemplateById(
      fromConventionTemplateId,
    ),
  );
  const connectedUserJwt = useAppSelector(authSelectors.connectedUserJwt);
  const currentUser = useAppSelector(connectedUserSelectors.currentUser);
  const acquisitionParams = useGetAcquisitionParams();

  const shouldPrefillAgencyReferent =
    mode === "create-convention-from-scratch" ||
    ("shouldPrefillAgencyReferent" in route.params &&
      route.params.shouldPrefillAgencyReferent === true);

  const currentUserAgencyReferentName =
    currentUser && isAgencyUser(currentUser)
      ? {
          firstName: currentUser.firstName,
          lastName: currentUser.lastName,
        }
      : {
          firstName: "",
          lastName: "",
        };

  const agencyReferentName = getAgencyReferentName(
    fetchedConvention,
    currentUserAgencyReferentName,
  );

  const initialValues = useRef<CreateConventionPresentationInitialValues>({
    ...makeEmptyConventionInitialValues({
      internshipKind,
    }),
    ...acquisitionParams,
    ...(shouldPrefillAgencyReferent
      ? { agencyReferent: agencyReferentName }
      : {}),
    isEstablishmentBanned: false,
  }).current;

  useEffect(() => {
    const siret = initialValues.siret;
    if (siret) {
      dispatch(
        siretSlice.actions.siretModified({
          feedbackTopic: "siret-input",
          siret,
          addressAutocompleteLocator: "convention-immersion-address",
        }),
      );
    }
  }, [dispatch, initialValues.siret]);

  const conventionPresentationFromDraft = useMemo(
    () =>
      fetchedConventionDraft &&
      conventionPresentationFromConventionDraft(fetchedConventionDraft),
    [fetchedConventionDraft],
  );

  const isTemplateForm =
    ["create-convention-template", "edit-convention-template"].includes(mode) &&
    !!connectedUserJwt &&
    !!currentUser;

  const conventionPresentationFromConventionTemplate = useMemo(() => {
    if (!fetchedConventionTemplate) return undefined;

    return isTemplateForm
      ? makeConventionTemplatePresentationFromConventionTemplate(
          fetchedConventionTemplate,
        )
      : makeConventionPresentationFromConventionTemplate(
          fetchedConventionTemplate,
        );
  }, [fetchedConventionTemplate, isTemplateForm]);

  const defaultValues: ConventionFormInitialValues = useMemo(() => {
    const isCreationMode = creationFormModes.includes(
      mode as ExcludeFromExisting<
        ConventionFormMode,
        "edit-convention" | "edit-convention-template"
      >,
    );

    if (isTemplateForm) {
      return isCreationMode
        ? replaceEmptyValuesByUndefinedFromObject(initialValues)
        : conventionPresentationFromConventionTemplate || initialValues;
    }

    const conventionFromTemplate =
      conventionPresentationFromConventionTemplate &&
      isCreateConventionPresentationInitialValues(
        conventionPresentationFromConventionTemplate,
      )
        ? conventionPresentationFromConventionTemplate
        : undefined;

    const convention: CreateConventionPresentationInitialValues =
      fetchedConvention ||
      conventionPresentationFromDraft ||
      conventionFromTemplate ||
      initialValues;

    const hasRouteParam = <TKey extends ConventionParamKey, TValue>(
      params: object,
      key: TKey,
    ): params is Record<TKey, TValue> => key in params;

    const pickConventionValueFromRouteParams = <
      TKey extends ConventionParamKey,
    >(
      key: TKey,
    ): ConventionRouteParams[TKey] => {
      if (hasRouteParam<TKey, ConventionRouteParams[TKey]>(route.params, key))
        return route.params[key];

      return convention[key];
    };

    const immersionAppellationFromRoute = pickConventionValueFromRouteParams(
      "immersionAppellation",
    );
    const parsedEstablishmentOffer = establishmentFormOfferSchema.safeParse(
      immersionAppellationFromRoute,
    );

    const conventionDefaultValues: CreateConventionPresentationInitialValues = {
      ...convention,
      status: "READY_TO_SIGN",
      agencyReferent: isCreationMode
        ? {
            firstName:
              convention.agencyReferent?.firstName ??
              initialValues.agencyReferent?.firstName,
            lastName:
              convention.agencyReferent?.lastName ??
              initialValues.agencyReferent?.lastName,
          }
        : {
            firstName: convention.agencyReferent?.firstName ?? "",
            lastName: convention.agencyReferent?.lastName ?? "",
          },
      agencyId: pickConventionValueFromRouteParams("agencyId"),
      agencyDepartment: pickConventionValueFromRouteParams("agencyDepartment"),
      agencyKind: pickConventionValueFromRouteParams("agencyKind"),
      siret: pickConventionValueFromRouteParams("siret"),
      immersionAddress: pickConventionValueFromRouteParams("immersionAddress"),
      immersionAppellation: immersionAppellationFromRoute,
      remoteWorkMode: parsedEstablishmentOffer.success
        ? parsedEstablishmentOffer.data.remoteWorkMode
        : convention.remoteWorkMode,
      acquisitionCampaign:
        acquisitionParams.acquisitionCampaign || convention.acquisitionCampaign,
      acquisitionKeyword:
        acquisitionParams.acquisitionKeyword || convention.acquisitionKeyword,
      acquisitionMedium:
        acquisitionParams.acquisitionMedium || convention.acquisitionMedium,
    };

    return conventionDefaultValues;
  }, [
    mode,
    isTemplateForm,
    initialValues,
    fetchedConvention,
    conventionPresentationFromDraft,
    conventionPresentationFromConventionTemplate,
    agencyReferentName,
    shouldPrefillAgencyReferent,
    route,
    acquisitionParams,
  ]);

  return (
    <ConventionFormContent
      key={defaultValues.id}
      defaultValues={defaultValues}
      mode={mode}
      internshipKind={internshipKind}
      fromConventionTemplateId={fromConventionTemplateId}
    />
  );
};

const ConventionFormContent = ({
  defaultValues,
  mode,
  internshipKind,
  fromConventionTemplateId,
}: {
  defaultValues: ConventionFormInitialValues;
  mode: ConventionFormMode;
  internshipKind: InternshipKind;
  fromConventionTemplateId?: ConventionTemplateId;
}) => {
  const { cx } = useStyles();
  const dispatch = useDispatch();
  const route = useConventionRoute();
  const fromFtConnectedUser =
    defaultValues.signatories?.beneficiary?.federatedIdentity?.provider ===
    "ftConnect";

  const connectedUserJwt = useAppSelector(authSelectors.connectedUserJwt);
  const currentUser = useAppSelector(connectedUserSelectors.currentUser);
  const currentStep = useAppSelector(conventionSelectors.currentStep);
  const isLoading = useAppSelector(conventionSelectors.isLoading);
  const isFetchingSiret = useAppSelector(siretSelectors.isFetching);
  const establishmentNumberEmployeesRange = useAppSelector(
    siretSelectors.establishmentInfos,
  )?.numberEmployeesRange;
  const agencyOptions = useSelector(agenciesSelectors.options);
  const agenciesFeedback = useSelector(agenciesSelectors.feedback);
  const areAgenciesLoading = useSelector(agenciesSelectors.isLoading);
  const federatedIdentity = useAppSelector(authSelectors.federatedIdentity);
  const establishmentAddressCountryCode = useAppSelector(
    siretSelectors.countryCode,
  );

  const conventionTemplateFeedback = useFeedbackTopic("convention-template");
  const isTemplateForm =
    ["create-convention-template", "edit-convention-template"].includes(mode) &&
    !!connectedUserJwt &&
    !!currentUser;
  const shouldShowShareConventionDraftButton =
    mode !== "edit-convention" && !isTemplateForm;

  const presentationSchema = useMemo(
    () =>
      makeConventionPresentationSchemaWithNormalizedInput({ isTemplateForm }),
    [isTemplateForm],
  );

  const reduxFormUiReady = useWaitForReduxFormUiReadyBeforeInitialisation(
    defaultValues,
    mode,
  );

  const methods = useForm<ConventionFormInitialValues>({
    defaultValues,
    resolver: zodResolver(presentationSchema),
    mode: "onTouched",
  });

  const {
    handleSubmit,
    setValue,
    clearErrors,
    getValues,
    getFieldState,
    formState,
    register,
  } = methods;

  const [
    shouldShowUnavailableAgencyAlert,
    setShouldShowUnavailableAgencyAlert,
  ] = useState(false);
  const wereAgenciesLoadingRef = useRef(false);

  useEffect(() => {
    const justFinishedLoadingAgencies =
      wereAgenciesLoadingRef.current && !areAgenciesLoading;
    wereAgenciesLoadingRef.current = areAgenciesLoading;

    if (mode === "edit-convention") return;
    if (!justFinishedLoadingAgencies) return;
    if (agenciesFeedback.kind !== "agencyOptionsFetched") return;
    const agencyId = getValues("agencyId");
    if (!agencyId || agencyOptions.some(({ id }) => id === agencyId)) return;

    setValue("agencyId", "", { shouldTouch: true, shouldValidate: true });
    setValue("agencyKind", undefined);
    setShouldShowUnavailableAgencyAlert(true);
  }, [
    agencyOptions,
    agenciesFeedback.kind,
    areAgenciesLoading,
    getValues,
    mode,
    setValue,
  ]);

  const { errors, submitCount } = formState;

  const conventionValues = getValues();

  const conventionFieldsLabels = formConventionFieldsLabels({
    internshipKind: conventionValues.internshipKind,
    isConventionTemplate: isTemplateForm,
  });
  const { getFormFields } = getFormContents(conventionFieldsLabels);
  const getFieldError = makeFieldError(formState);
  const formContents = getFormFields();

  const t = useConventionTexts(conventionValues.internshipKind);

  const sidebarContent = sidebarStepContent(
    conventionValues.internshipKind ?? "immersion",
  );

  const saveConvention = (
    convention: ConventionFormInitialValues,
    selectedAgency: AgencyOption | undefined,
  ) => {
    if (!selectedAgency || !convention.agencyId) {
      throw errorMessage.agency.notFound({
        agencyId: convention.agencyId ?? "",
      });
    }
    const conventionToSave: ConventionReadDto = {
      ...conventionSchema.parse(convention),
      agencyDepartment: convention.agencyDepartment ?? "",
      workConditions: undefinedIfEmptyString(convention.workConditions),
      agencyReferent: {
        firstName: undefinedIfEmptyString(convention.agencyReferent?.firstName),
        lastName: undefinedIfEmptyString(convention.agencyReferent?.lastName),
      },
      establishmentNumberEmployeesRange:
        establishmentNumberEmployeesRange === ""
          ? undefined
          : establishmentNumberEmployeesRange,
      agencySiret: "",
      agencyKind: selectedAgency.kind,
      agencyName: selectedAgency.name,
      agencyContactEmail: "",
      agencyValidationSteps: "validator-only",
      assessment: null,
      lastReminders: makeEmptyLastReminders(),
      isEstablishmentBanned: false,
    };
    dispatch(
      conventionSlice.actions.showSummaryChangeRequested({
        showSummary: true,
        convention: conventionToSave,
        fromConventionDraftId: conventionValues.fromConventionDraftId,
      }),
    );
  };

  const saveConventionTemplate = (
    convention: ConventionFormInitialValues,
    selectedAgency: AgencyOption | undefined,
  ) => {
    if (!selectedAgency && convention.agencyId) {
      throw errorMessage.agency.notFound({
        agencyId: convention.agencyId ?? "",
      });
    }
    if (!connectedUserJwt || !currentUser) {
      throw errorMessage.user.unauthorized();
    }
    if (isCreateConventionPresentationInitialValues(convention)) {
      throw new Error("Le nom du modèle de convention est requis.");
    }
    const conventionToSave: ConventionTemplate = toConventionTemplate({
      convention,
      userId: currentUser.id,
      establishmentNumberEmployeesRange,
      selectedAgencyKind: selectedAgency?.kind,
      fromConventionTemplateId,
    });

    dispatch(
      conventionTemplateSlice.actions.createOrUpdateConventionTemplateRequested(
        {
          conventionTemplate: conventionToSave,
          jwt: connectedUserJwt,
          feedbackTopic: "convention-template",
        },
      ),
    );

    if (mode === "create-convention-template") {
      frontRoutes
        .conventionTemplate({
          fromRoute:
            "fromRoute" in route.params &&
            isConventionTemplateFromRoute(route.params.fromRoute)
              ? route.params.fromRoute
              : "agencyDashboard",
          conventionTemplateId: conventionToSave.id,
        })
        .replace();
    }
  };

  const accordionsRef = useRef<Array<ElementRef<"div">>>([]);

  const [emailValidationErrors, setEmailValidationErrors] =
    useState<EmailValidationErrorsState>({});

  const accordionExpandDelayMs = 400;
  const openStep = (step: NumberOfSteps, onStepOpened: () => void): void => {
    setTimeout(onStepOpened, accordionExpandDelayMs);
    dispatch(conventionSlice.actions.setCurrentStep(step));
  };

  const formUiSections = makeFormUiSections({
    internshipKind: conventionValues.internshipKind,
    isConventionTemplate: isTemplateForm,
  });

  const {
    stepsInError,
    errorSummaryRef,
    focusErrorSummary,
    onErrorSummaryStepClick,
  } = useConventionErrorSummary({
    submitCount,
    errorPaths: keys(displayReadableError(errors)),
    rejectedEmailRoles: keys(emailValidationErrors),
    formUiSections,
    openStep,
    getStepElement: (step) => accordionsRef.current[step - 1],
  });

  const onSubmit: SubmitHandler<ConventionFormInitialValues> = (convention) => {
    if (keys(emailValidationErrors).length > 0) {
      focusErrorSummary();
      return;
    }
    const selectedAgency = agencyOptions.find(
      (agencyOption) => agencyOption.id === convention.agencyId,
    );
    if (!isTemplateForm) {
      saveConvention(convention, selectedAgency);
      return;
    }

    saveConventionTemplate(convention, selectedAgency);
  };

  const onVerifyConvention = handleSubmit(onSubmit, (invalidErrors) => {
    focusErrorSummary();
    // biome-ignore lint/suspicious/noConsole: debug purpose
    console.error(conventionValues, invalidErrors);
  });

  const {
    agencyId: agencyIdField,
    agencyDepartment: agencyDepartmentField,
    agencyKind: agencyKindField,
    remoteWorkMode: remoteWorkModeField,
  } = getFormFields();

  const onDepartmentCodeChangedMemoized = useCallback(
    (departmentCode: DepartmentCode) =>
      dispatch(
        agenciesSlice.actions.fetchAgencyOptionsRequested({
          filterKind: makeListAgencyOptionsKindFilter({
            convention: conventionValues,
            shouldListAll: false,
          }),
          departmentCode,
        }),
      ),
    [dispatch, conventionValues.internshipKind, federatedIdentity],
  );

  const clearErrorsBeforeFirstSubmit = (): void => {
    if (submitCount > 0) return;
    // biome-ignore lint/suspicious/noConsole: debug purpose
    console.info("CLEAR ALL ERRORS");
    clearErrors();
  };

  const makeAccordionProps = (step: NumberOfSteps) => ({
    ref: (element: HTMLDivElement) => {
      accordionsRef.current[step - 1] = element;
      return element;
    },
    onExpandedChange: () => {
      clearErrorsBeforeFirstSubmit();
      openStep(step, () => {
        accordionsRef.current[step - 1]?.scrollIntoView({
          behavior: "smooth",
        });
      });
    },
    expanded: currentStep === step,
    id: domElementIds.conventionImmersion.step({ currentStep: step }),
  });

  const conventionIsLoading = isLoading || !reduxFormUiReady;

  const stepsStatus = useMemo(() => {
    const parseResult = presentationSchema.safeParse(conventionValues);
    const fieldErrors: Record<string, string[]> = parseResult.success
      ? {}
      : parseResult.error.issues.reduce(
          (acc, issue) => {
            const path = issue.path.join(".");
            acc[path] = [issue.message];
            return acc;
          },
          {} as Record<string, string[]>,
        );

    const fieldHasError = (stepField: string) =>
      Object.keys(fieldErrors).some(
        (errKey) =>
          (fieldErrors[errKey]?.length ?? 0) > 0 &&
          (stepField === errKey || stepField.startsWith(`${errKey}.`)),
      );

    return formUiSections.reduce<Record<number, StepSeverity>>(
      (status, stepFields, index) => {
        const step = index + 1;
        const hasErrors = stepFields.some((f) => fieldHasError(f as string));
        const isTouched = stepFields.some(
          (f) => getFieldState(f as keyof ConventionPresentation).isTouched,
        );
        status[step] = hasErrors ? (isTouched ? "error" : "info") : "success";
        return status;
      },
      {},
    );
  }, [conventionValues, presentationSchema, formUiSections, getFieldState]);

  const submitButtonLabel = useMemo(() => {
    if (isTemplateForm) {
      return mode === "create-convention-template"
        ? "Créer un modèle de convention"
        : "Modifier le modèle de convention";
    }
    return "Vérifier la demande";
  }, [isTemplateForm, mode]);

  useScrollTo(!!conventionTemplateFeedback);

  useEffect(() => {
    outOfReduxDependencies.localDeviceRepository.delete("conventionDraftId");
    dispatch(conventionSlice.actions.setCurrentStep(1));
  }, [dispatch]);

  useEffect(() => {
    if (mode === "edit-convention") {
      clearErrorsBeforeFirstSubmit();
    }
  }, [conventionValues.id]);

  useEffect(() => {
    if (defaultValues.siret) {
      dispatch(
        siretSlice.actions.siretModified({
          siret: defaultValues.siret,
          addressAutocompleteLocator: "convention-immersion-address",
          feedbackTopic: "siret-input",
        }),
      );
    }

    if (
      defaultValues.immersionAppellation?.appellationCode &&
      defaultValues.immersionAppellation?.appellationLabel &&
      defaultValues.immersionAppellation?.romeCode &&
      defaultValues.immersionAppellation?.romeLabel
    ) {
      dispatch(
        appellationSlice.actions.selectSuggestionRequested({
          item: {
            appellationCode: defaultValues.immersionAppellation.appellationCode,
            appellationLabel:
              defaultValues.immersionAppellation.appellationLabel,
            romeCode: defaultValues.immersionAppellation.romeCode,
            romeLabel: defaultValues.immersionAppellation.romeLabel,
          },
          locator: "convention-profession",
        }),
      );
    }

    if (
      defaultValues.signatories?.beneficiaryCurrentEmployer?.businessAddress
    ) {
      dispatch(
        geocodingSlice.actions.fetchSuggestionsRequested({
          lookup:
            defaultValues.signatories.beneficiaryCurrentEmployer
              .businessAddress,
          selectFirstSuggestion: true,
          countryCode: defaultCountryCode,
          locator: "convention-beneficiary-current-employer-address",
        }),
      );
    }

    if (
      defaultValues.internshipKind === "mini-stage-cci" &&
      defaultValues.signatories?.beneficiary &&
      "levelOfEducation" in defaultValues.signatories.beneficiary &&
      defaultValues.signatories.beneficiary.address?.streetNumberAndAddress !=
        null &&
      defaultValues.signatories.beneficiary.address.postcode != null &&
      defaultValues.signatories.beneficiary.address.departmentCode != null &&
      defaultValues.signatories.beneficiary.address.city != null
    ) {
      dispatch(
        geocodingSlice.actions.selectSuggestionRequested({
          item: {
            address: {
              streetNumberAndAddress:
                defaultValues.signatories.beneficiary.address
                  .streetNumberAndAddress,
              postcode: defaultValues.signatories.beneficiary.address.postcode,
              departmentCode:
                defaultValues.signatories.beneficiary.address.departmentCode,
              city: defaultValues.signatories.beneficiary.address.city,
              countryCode: establishmentAddressCountryCode ?? "FR",
            },
            position: { lat: 0, lon: 0 },
          },
          locator: "convention-beneficiary-address",
        }),
      );
    }
  }, [defaultValues, dispatch, establishmentAddressCountryCode]);

  return (
    <>
      {conventionIsLoading && <Loader />}
      <ConventionFormLayout
        form={
          <FormProvider {...methods}>
            {!isTemplateForm && (
              <>
                <div className={cx("fr-text")}>
                  {t.intro.conventionFormDescription}
                </div>
                {mode !== "edit-convention" && (
                  <Alert
                    severity="info"
                    small
                    description={t.intro.conventionCreationNotification}
                  />
                )}
                <p className={fr.cx("fr-text--xs", "fr-mt-3w")}>
                  Tous les champs marqués d'une astérisque (*) sont
                  obligatoires.
                </p>
              </>
            )}

            <form
              id={domElementIds.conventionImmersion.form({
                mode,
                internshipKind,
              })}
            >
              <input
                type="hidden"
                {...formContents["signatories.beneficiary.federatedIdentity"]}
              />
              {isTemplateForm && (
                <Input
                  label={formContents.name.label}
                  nativeInputProps={{
                    ...register("name"),
                    id: domElementIds.conventionTemplate.form.nameInput,
                  }}
                  {...getFieldError("name")}
                />
              )}
              <div className={fr.cx("fr-accordions-group")}>
                <Accordion
                  titleAs="h2"
                  label={
                    <SectionTitle
                      title={`1. ${t.agencySection.title}`}
                      step={1}
                      currentStep={currentStep}
                      stepsStatus={stepsStatus}
                      showStepStatus={!isTemplateForm}
                    />
                  }
                  {...makeAccordionProps(1)}
                >
                  {shouldShowUnavailableAgencyAlert && (
                    <Alert
                      id={
                        domElementIds.conventionImmersion.conventionSection
                          .unavailableInitialAgencyAlert
                      }
                      severity="warning"
                      small
                      closable
                      onClose={() => setShouldShowUnavailableAgencyAlert(false)}
                      className={fr.cx("fr-mb-3w")}
                      description={
                        "La structure d'accompagnement initialement choisie n'est plus disponible. Veuillez sélectionner une autre structure pour poursuivre. Votre département reste inchangé."
                      }
                    />
                  )}
                  <AgencySelector
                    fields={{
                      agencyDepartmentField,
                      agencyIdField,
                      agencyKindField,
                    }}
                    shouldFilterDelegationPrescriptionAgencyKind={false}
                    shouldShowAgencyKindField={
                      conventionValues?.internshipKind === "immersion"
                    }
                    agencyDepartmentOptions={departmentOptions}
                    onDepartmentCodeChangedMemoized={
                      onDepartmentCodeChangedMemoized
                    }
                    agencyOptions={agencyOptions}
                    isLoading={areAgenciesLoading}
                    isFetchAgencyOptionsError={
                      agenciesFeedback.kind === "errored"
                    }
                  />
                  <Input
                    label={formContents["agencyReferent.firstName"].label}
                    hintText={formContents["agencyReferent.firstName"].hintText}
                    nativeInputProps={{
                      ...formContents["agencyReferent.firstName"],
                      ...register("agencyReferent.firstName"),
                    }}
                    {...getFieldError("agencyReferent.firstName")}
                  />
                  <Input
                    label={formContents["agencyReferent.lastName"].label}
                    hintText={formContents["agencyReferent.lastName"].hintText}
                    nativeInputProps={{
                      ...formContents["agencyReferent.lastName"],
                      ...register("agencyReferent.lastName"),
                    }}
                    {...getFieldError("agencyReferent.lastName")}
                  />
                </Accordion>

                <Accordion
                  titleAs="h2"
                  label={
                    <SectionTitle
                      title={`2. ${t.beneficiarySection.title}`}
                      step={2}
                      currentStep={currentStep}
                      stepsStatus={stepsStatus}
                      showStepStatus={!isTemplateForm}
                    />
                  }
                  {...makeAccordionProps(2)}
                >
                  <BeneficiaryFormSection
                    internshipKind={conventionValues.internshipKind}
                    emailValidationErrors={emailValidationErrors}
                    setEmailValidationErrors={setEmailValidationErrors}
                    fromFtConnectedUser={fromFtConnectedUser}
                    isConventionTemplate={isTemplateForm}
                  />
                </Accordion>
                <Accordion
                  titleAs="h2"
                  label={
                    <SectionTitle
                      title={`3. ${t.establishmentSection.title}`}
                      step={3}
                      currentStep={currentStep}
                      stepsStatus={stepsStatus}
                      showStepStatus={!isTemplateForm}
                    />
                  }
                  {...makeAccordionProps(3)}
                >
                  <EstablishmentFormSection
                    emailValidationErrors={emailValidationErrors}
                    setEmailValidationErrors={setEmailValidationErrors}
                    isConventionTemplate={isTemplateForm}
                  />
                </Accordion>
                <Accordion
                  titleAs="h2"
                  label={
                    <SectionTitle
                      title={`4. ${t.immersionHourLocationSection.title}`}
                      step={4}
                      currentStep={currentStep}
                      stepsStatus={stepsStatus}
                      showStepStatus={!isTemplateForm}
                    />
                  }
                  {...makeAccordionProps(4)}
                >
                  <h4 className={fr.cx("fr-mb-2w")}>
                    {t.immersionHourLocationSection.locationTitle}
                  </h4>
                  <RadioButtons
                    legend={remoteWorkModeField.label}
                    id={remoteWorkModeField.id}
                    orientation="horizontal"
                    options={remoteWorkModes.map((remoteWorkMode) => ({
                      label: remoteWorkModeLabels[remoteWorkMode].label,
                      nativeInputProps: {
                        value: remoteWorkMode,
                        checked:
                          conventionValues.remoteWorkMode === remoteWorkMode,
                        onChange: () => {
                          setValue("remoteWorkMode", remoteWorkMode, {
                            shouldValidate: true,
                          });
                        },
                      },
                    }))}
                    {...getFieldError("remoteWorkMode")}
                  />
                  {conventionValues.remoteWorkMode &&
                    isRemotableWorkMode(conventionValues.remoteWorkMode) && (
                      <Alert
                        severity="info"
                        className={fr.cx("fr-mb-4w")}
                        small
                        description="Pensez à préciser le lieu du télétravail (domicile, espace de coworking, etc.) dans la section 'Détails de l'immersion professionnelle'"
                      />
                    )}
                  <AddressAutocompleteWithCountrySelect
                    {...formContents.immersionAddress}
                    hideCountrySelect={
                      conventionValues.internshipKind === "mini-stage-cci"
                    }
                    countryCode={
                      conventionValues.internshipKind === "mini-stage-cci"
                        ? defaultCountryCode
                        : (establishmentAddressCountryCode ?? undefined)
                    }
                    selectProps={{
                      inputId:
                        domElementIds.conventionImmersion.conventionSection
                          .immersionAddress,
                    }}
                    locator="convention-immersion-address"
                    onAddressSelected={(addressAndPosition) => {
                      setValue(
                        "immersionAddress",
                        addressDtoToString(addressAndPosition.address),
                      );
                    }}
                    onAddressClear={() => {
                      setValue("immersionAddress", "");
                    }}
                    disabled={isFetchingSiret}
                    initialInputValue={conventionValues.immersionAddress}
                    {...getFieldError("immersionAddress")}
                  />
                  <ScheduleSection
                    internshipKind={conventionValues.internshipKind}
                    isConventionTemplate={isTemplateForm}
                  />
                </Accordion>
                <Accordion
                  titleAs="h2"
                  label={
                    <SectionTitle
                      title={`5. ${t.immersionDetailsSection.title}`}
                      step={5}
                      currentStep={currentStep}
                      stepsStatus={stepsStatus}
                      showStepStatus={!isTemplateForm}
                    />
                  }
                  {...makeAccordionProps(5)}
                >
                  <ImmersionDetailsSection
                    isConventionTemplate={isTemplateForm}
                  />
                </Accordion>
              </div>

              <ConventionErrorSummary
                steps={stepsInError}
                title={t.errorSummary.title}
                stepTitles={{
                  1: t.agencySection.title,
                  2: t.beneficiarySection.title,
                  3: t.establishmentSection.title,
                  4: t.immersionHourLocationSection.title,
                  5: t.immersionDetailsSection.title,
                }}
                errorSummaryRef={errorSummaryRef}
                onStepLinkClick={onErrorSummaryStepClick}
              />

              <div className={fr.cx("fr-mt-4w", "fr-hidden", "fr-unhidden-lg")}>
                <Button
                  disabled={isLoading}
                  iconId="fr-icon-checkbox-circle-line"
                  iconPosition="left"
                  type="button"
                  nativeButtonProps={{
                    id: isTemplateForm
                      ? domElementIds.conventionTemplate.form.submitFormButton
                      : domElementIds.conventionImmersion.submitFormButton,
                  }}
                  onClick={onVerifyConvention}
                >
                  {submitButtonLabel}
                </Button>
              </div>
            </form>
          </FormProvider>
        }
        sidebar={
          <ConventionFormSidebar
            currentStep={currentStep}
            sidebarContent={sidebarContent}
            sidebarFooter={
              <>
                {shouldShowShareConventionDraftButton &&
                  isCreateConventionPresentationInitialValues(
                    conventionValues,
                  ) && (
                    <ShareConventionDraft
                      conventionFormData={{
                        ...conventionValues,
                        agencyKind: isAllAgencyKinds(
                          conventionValues.agencyKind,
                        )
                          ? undefined
                          : conventionValues.agencyKind,
                      }}
                    />
                  )}
                <Button
                  disabled={isLoading}
                  type="button"
                  id={
                    isTemplateForm
                      ? domElementIds.conventionTemplate.form
                          .submitFormButtonMobile
                      : domElementIds.conventionImmersion.submitFormButtonMobile
                  }
                  onClick={onVerifyConvention}
                >
                  {submitButtonLabel}
                </Button>
              </>
            }
          />
        }
      />
    </>
  );
};

const useWaitForReduxFormUiReadyBeforeInitialisation = (
  initialValues: ConventionFormInitialValues,
  mode: ConventionFormMode,
) => {
  const [reduxFormUiReady, setReduxFormUiReady] = useState<boolean>(false);
  const dispatch = useDispatch();

  useEffect(() => {
    if (initialValues.signatories?.beneficiary?.birthdate) {
      dispatch(
        conventionSlice.actions.isMinorChanged(
          isBeneficiaryMinor({
            hasBeneficiaryRepresentative:
              !!initialValues.signatories.beneficiaryRepresentative,
            beneficiaryBirthdate:
              initialValues.signatories.beneficiary.birthdate,
            conventionDateStart: initialValues.dateStart,
          }),
        ),
      );
    }
    dispatch(
      conventionSlice.actions.isCurrentEmployerChanged(
        !!initialValues.signatories?.beneficiaryCurrentEmployer,
      ),
    );
    if (mode !== "edit-convention") {
      dispatch(
        conventionSlice.actions.isTutorEstablishmentRepresentativeChanged(
          isEstablishmentTutorIsEstablishmentRepresentative(initialValues),
        ),
      );
    }
    setReduxFormUiReady(true);
  }, [dispatch, initialValues, mode]);

  return reduxFormUiReady;
};

const SectionTitle = ({
  title,
  step,
  stepsStatus,
  currentStep,
  showStepStatus,
}: {
  title: string;
  step: number;
  stepsStatus: Record<number, StepSeverity>;
  currentStep: NumberOfSteps;
  showStepStatus: boolean;
}): ReactNode => {
  const badgeData: Record<
    StepSeverity,
    {
      severity: StepSeverity;
      label: string;
    }
  > = {
    error: { severity: "error", label: "Erreur" },
    success: { severity: "success", label: "Complet" },
    info: { severity: "info", label: "À compléter" },
  };

  const { label, severity } = badgeData[stepsStatus[step] ?? "info"];

  return (
    <AccordionLabel
      title={currentStep === step ? <strong>{title}</strong> : title}
      badge={
        showStepStatus ? <Badge severity={severity}>{label}</Badge> : undefined
      }
    />
  );
};

const getAgencyReferentName = (
  fetchedConvention: ConventionReadDto | null,
  currentUserAgencyReferentName: { firstName: string; lastName: string },
): WithFirstNameAndLastName =>
  !fetchedConvention?.signatories.beneficiary.federatedIdentity?.payload
    ?.advisor
    ? currentUserAgencyReferentName
    : {
        firstName:
          fetchedConvention.signatories.beneficiary.federatedIdentity.payload
            .advisor.firstName,
        lastName:
          fetchedConvention.signatories.beneficiary.federatedIdentity.payload
            .advisor.lastName,
      };
