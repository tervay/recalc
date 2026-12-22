// Rendered on every page but hidden by CSS unless the starry theme is active,
// so the theme init script can show it before hydration without a flash.
export function Starfield() {
  return (
    <div className="starfield" aria-hidden="true" data-testid="starfield">
      <div className="starfield-near" />
    </div>
  );
}
