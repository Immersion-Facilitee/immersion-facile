import type { InseeEstablishmentDto, SiretDto } from "shared";
import type { KyselyDb } from "../../../../config/pg/kysely/kyselyUtils";
import type {
  InseeEstablishmentRepository,
  InseeEstablishmentWithCheckDate,
} from "../ports/InseeEstablishmentRepository";

export class PgInseeEstablishmentRepository
  implements InseeEstablishmentRepository
{
  constructor(private transaction: KyselyDb) {}

  public async getBySiret(
    siret: SiretDto,
  ): Promise<InseeEstablishmentWithCheckDate | undefined> {
    const row = await this.transaction
      .selectFrom("insee_establishments_data")
      .selectAll()
      .where("siret", "=", siret)
      .executeTakeFirst();

    if (!row) return;

    return {
      inseeEstablishment: {
        siret: row.siret,
        businessName: row.name,
        ...(row.commercial_name !== null
          ? { commercialName: row.commercial_name }
          : {}),
        address: {
          streetNumberAndAddress: row.street_number_and_address,
          postcode: row.postcode,
          city: row.city,
          departmentCode: row.department_code,
        },
        communeInseeCode: row.commune_insee_code,
        diffusionStatus: row.diffusion_status,
        isOpen: row.is_open,
        ...(row.naf_code !== null && row.naf_nomenclature !== null
          ? {
              nafDto: {
                code: row.naf_code,
                nomenclature: row.naf_nomenclature,
              },
            }
          : {}),
        numberEmployeesRange: row.number_employees,
      },
      lastInseeCheckDate: row.last_insee_check_date,
    };
  }

  public async save({
    inseeEstablishments,
    checkDate,
  }: {
    inseeEstablishments: InseeEstablishmentDto[];
    checkDate: Date;
  }): Promise<void> {
    if (inseeEstablishments.length === 0) return;

    await this.transaction
      .insertInto("insee_establishments_data")
      .values(
        inseeEstablishments.map((inseeEstablishment) => ({
          siret: inseeEstablishment.siret,
          name: inseeEstablishment.businessName,
          commercial_name: inseeEstablishment.commercialName ?? null,
          street_number_and_address:
            inseeEstablishment.address.streetNumberAndAddress,
          postcode: inseeEstablishment.address.postcode,
          city: inseeEstablishment.address.city,
          department_code: inseeEstablishment.address.departmentCode,
          commune_insee_code: inseeEstablishment.communeInseeCode,
          diffusion_status: inseeEstablishment.diffusionStatus,
          is_open: inseeEstablishment.isOpen,
          naf_code: inseeEstablishment.nafDto?.code ?? null,
          naf_nomenclature: inseeEstablishment.nafDto?.nomenclature ?? null,
          number_employees: inseeEstablishment.numberEmployeesRange,
          last_insee_check_date: checkDate,
        })),
      )
      .onConflict((oc) =>
        oc
          .column("siret")
          .doUpdateSet((eb) => ({
            name: eb.ref("excluded.name"),
            commercial_name: eb.ref("excluded.commercial_name"),
            street_number_and_address: eb.ref(
              "excluded.street_number_and_address",
            ),
            postcode: eb.ref("excluded.postcode"),
            city: eb.ref("excluded.city"),
            department_code: eb.ref("excluded.department_code"),
            commune_insee_code: eb.ref("excluded.commune_insee_code"),
            diffusion_status: eb.ref("excluded.diffusion_status"),
            is_open: eb.ref("excluded.is_open"),
            naf_code: eb.ref("excluded.naf_code"),
            naf_nomenclature: eb.ref("excluded.naf_nomenclature"),
            number_employees: eb.ref("excluded.number_employees"),
            last_insee_check_date: eb.ref("excluded.last_insee_check_date"),
          }))
          .where(({ eb, ref }) =>
            eb(
              "insee_establishments_data.last_insee_check_date",
              "<=",
              ref("excluded.last_insee_check_date"),
            ),
          ),
      )
      .execute();
  }

  public async deleteCheckedBefore({
    sirets,
    checkDate,
  }: {
    sirets: SiretDto[];
    checkDate: Date;
  }): Promise<void> {
    if (sirets.length === 0) return;

    await this.transaction
      .deleteFrom("insee_establishments_data")
      .where("siret", "in", sirets)
      .where("last_insee_check_date", "<", checkDate)
      .execute();
  }

  public async getSiretsNotCheckedSince({
    checkDate,
    limit,
  }: {
    checkDate: Date;
    limit: number;
  }): Promise<SiretDto[]> {
    const rows = await this.transaction
      .selectFrom("insee_establishments_data")
      .select("siret")
      .where("last_insee_check_date", "<", checkDate)
      .orderBy("last_insee_check_date", "asc")
      .orderBy("siret", "asc")
      .limit(limit)
      .execute();

    return rows.map(({ siret }) => siret);
  }

  public async getSiretsToFetchNotTriedSince({
    tryDate,
    limit,
  }: {
    tryDate: Date;
    limit: number;
  }): Promise<SiretDto[]> {
    const rows = await this.transaction
      .selectFrom("insee_establishments_to_fetch")
      .select("siret")
      .where((eb) =>
        eb.or([
          eb("last_try_date", "is", null),
          eb("last_try_date", "<", tryDate),
        ]),
      )
      .orderBy("last_try_date", (ob) => ob.asc().nullsFirst())
      .orderBy("siret", "asc")
      .limit(limit)
      .execute();

    return rows.map(({ siret }) => siret);
  }

  public async deleteSiretsToFetch(sirets: SiretDto[]): Promise<void> {
    if (sirets.length === 0) return;

    await this.transaction
      .deleteFrom("insee_establishments_to_fetch")
      .where("siret", "in", sirets)
      .execute();
  }

  public async markSiretsToFetchAsFailed({
    sirets,
    tryDate,
    batchError,
  }: {
    sirets: SiretDto[];
    tryDate: Date;
    batchError: string;
  }): Promise<void> {
    if (sirets.length === 0) return;

    await this.transaction
      .updateTable("insee_establishments_to_fetch")
      .set({ last_try_date: tryDate, last_batch_error: batchError })
      .where("siret", "in", sirets)
      .execute();
  }
}
