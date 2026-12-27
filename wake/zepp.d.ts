// Both functions appear in the official UI reference. Device types 4.0 omit their exports.
declare module '@zos/ui' {
  export function getAppWidgetSize(): { w: number; h: number; radius: number; margin: number }
  export function deleteWidget(view: unknown): boolean
}
export {}
