export const mediaIdPattern = /(?:douban-\d+|xiaoyuzhou-[a-f0-9]{24}|apple-\d+|youtube-[A-Za-z0-9_-]{11}|bilibili-(?:BV[A-Za-z0-9]{10}|av\d+)(?:-p\d+)?)/.source;
const mediaId = new RegExp('^' + mediaIdPattern + '$');
const appendAnchor = new RegExp('^' + mediaIdPattern + '-[a-z][a-z0-9-]{0,39}$');
export const isMediaId = (id: string): boolean => mediaId.test(id);
export const isAppendAnchor = (anchor: string): boolean => appendAnchor.test(anchor);
