// Asks Fleet about many things, a few at a time. The answers come in the order of the items.
export async function eachOf<T, R>(items: T[], ask: (item: T) => Promise<R>, atOnce = 6) {
  const answers: R[] = []
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      try {
        answers[i] = await ask(items[i])
      } catch (e) {
        next = items.length // the whole thing has failed: do not ask for the rest
        throw e
      }
    }
  }
  await Promise.all(Array.from({ length: atOnce }, worker))
  return answers
}
