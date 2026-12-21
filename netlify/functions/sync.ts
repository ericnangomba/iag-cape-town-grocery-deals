// Placeholder sync function for Netlify Scheduled Function.
// No retailer ingestion in preview. Data is sample-only.
export default async function handler() {
  return {
    statusCode: 200,
    body: JSON.stringify({ ok: true, message: "sync placeholder" }),
  };
}
