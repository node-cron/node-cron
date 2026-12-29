export function task() {
    const err = new Error('request failed');
    err.code = 'ECONNRESET';
    err.request = {};
    err.request.self = err.request;
    throw err;
}
