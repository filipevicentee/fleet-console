import { FormError } from '../utils/fields'

// Actions are not wired to Fleet yet.
export const todo = () => {}

export const notConnected = async (): Promise<void> => {
  throw new FormError('Saving is not connected to Fleet yet.')
}
