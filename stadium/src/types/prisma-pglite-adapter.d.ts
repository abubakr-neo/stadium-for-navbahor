declare module "prisma-pglite/dist/adapter/prisma-pglite-adapter/pglite.js" {
  import type { PGlite } from "@electric-sql/pglite";
  import type { SqlDriverAdapterFactory } from "@prisma/driver-adapter-utils";

  export class PrismaPGliteAdapterFactory implements SqlDriverAdapterFactory {
    readonly provider = "postgres";
    readonly adapterName: string;
    constructor(pgliteClient: PGlite);
    connect(): Promise<ReturnType<SqlDriverAdapterFactory["connect"]> extends Promise<infer T> ? T : never>;
    connectToShadowDb(): Promise<ReturnType<SqlDriverAdapterFactory["connect"]> extends Promise<infer T> ? T : never>;
  }
}
