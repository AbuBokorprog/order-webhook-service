export type TErrorDetail = { path: string; message: string }

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: TErrorDetail[],
  ) {
    super(message)
    this.name = 'AppError'
  }
}
