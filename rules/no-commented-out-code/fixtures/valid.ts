// const legacy = true;
export const a = 1
// const first = 1;
// const second = 2;
// const third = 3;
export const b = 2
// Example:
// const client = createClient();
// await client.connect();
// const rows = await client.query("select 1");
// client.close();
export const c = 3
/**
 * Opens a client.
 * @example
 * // const client = createClient();
 * // await client.connect();
 * // const rows = await client.query("select 1");
 * // client.close();
 */
export const open = () => c
// const one = 1;
// const two = 2;

// const three = 3;
// const four = 4;
export const d = 4
export const e = 5 // set e;
export const f = 6 // set f;
export const g = 7 // set g;
export const h = 8 // set h;
// We retry twice (see the gateway docs)
// because the first call often times out,
// and a third call rarely helps (measured in March)
// so two is the limit.
export const retries = 2
