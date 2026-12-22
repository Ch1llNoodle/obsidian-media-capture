/** A service claiming more data must advance its cursor within the page budget. */
export function pageGuard(limit: number) {
    const seen = new Set<string | number>();
    return (cursor: string | number, count: number): void => {
        if (!count || !cursor || (typeof cursor === 'number' && !Number.isFinite(cursor)) || seen.has(cursor)) {
            throw new Error('分页数据异常，已停止同步。');
        }
        seen.add(cursor);
        if (seen.size >= limit) throw new Error('超出分页上限，未保存不完整的列表。');
    };
}
