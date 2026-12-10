/**
 * Fixture documents live at the repo root (see the @fixtures alias in
 * vite.config.ts). They contain full InstructionDoc IR, so the static import
 * is declared as such rather than letting the compiler infer a structural
 * type from the JSON file (which may not exist until integration).
 */
declare module '@fixtures/*' {
  const doc: import('@atlas/core').InstructionDoc;
  export default doc;
}
