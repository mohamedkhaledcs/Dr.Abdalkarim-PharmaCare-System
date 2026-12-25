declare module '@/vendor/qrcode' {
  interface QrCode {
    addData(data: string): void
    make(): void
    createSvgTag(options?: { cellSize?: number; margin?: number; scalable?: boolean }): string
    createDataURL(cellSize?: number, margin?: number): string
  }
  const qrcode: (typeNumber: number, errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H') => QrCode
  export default qrcode
}
