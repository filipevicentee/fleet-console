// Where to go once signed in: the page someone came from, if it is one of this console other than the sign-in page.
export const afterSignIn = (from?: string) => (from && /^\/(?!\/|login\b)/.test(from) ? from : '/')
