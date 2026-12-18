/**
 * An empty module, for a dependency's optional `require` that this app never reaches.
 *
 * The only user is `@aws-sdk/client-s3` (see `turbopack.resolveAlias` in next.config.ts):
 * unzipper 0.12 requires it inside `Open.s3_v3`, a function for reading a zip stored on
 * Amazon S3. exceljs only uses unzipper to READ a workbook and we only ever write one,
 * so the function is never called — but Turbopack resolves every `require` it can see,
 * and fails the build on a package that is not installed.
 */
export {};
