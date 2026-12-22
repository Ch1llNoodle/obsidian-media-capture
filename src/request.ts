import { requestUrl, type RequestUrlParam, type RequestUrlResponse } from 'obsidian';

// Obsidian buffers responses and has no abort signal. Bound the caller's wait and
// never hand a late response to a parser or a writer.
export async function request(options: RequestUrlParam, active: () => void = () => {}, timeout = 15000): Promise<RequestUrlResponse> {
    active();
    let timer: number | undefined;
    try {
        const expiry = new Promise<never>((_, reject) => {
            timer = window.setTimeout(() => reject(new Error('Request timed out')), timeout);
        });
        const response = await Promise.race([requestUrl(options), expiry]);
        active();
        return response;
    } finally {
        window.clearTimeout(timer);
    }
}
