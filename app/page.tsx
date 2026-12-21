export default function HomePage() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", maxWidth: "800px", margin: "0 auto" }}>
      <h1>Cape Town Grocery Deals</h1>
      <p>
        Cape Town household grocery deal comparison — <strong>sample data only</strong>. <em>Not production-ready.</em>
      </p>
      <p style={{ color: "#666", fontSize: "0.9rem" }}>
        Track savings across Checkers, Pick n Pay, Shoprite, Woolworths, SPAR. Preview shows static data until
        real deal sources are integrated.
      </p>
    </main>
  );
}