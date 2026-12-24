// How wide a signed-in page gets. One column on phones and tablets, then the
// same width on every page from 1100px up, so moving between tabs never makes
// the page jump. Pages put their cards in columns at the same 1100px.
export const PAGE_WIDTH = 'mx-auto max-w-2xl min-[1100px]:max-w-5xl 2xl:max-w-6xl min-[1800px]:max-w-7xl';

// For pages that are one wide table or list, which use a tablet's width too.
export const TABLE_PAGE_WIDTH = 'mx-auto max-w-5xl 2xl:max-w-6xl min-[1800px]:max-w-7xl';
