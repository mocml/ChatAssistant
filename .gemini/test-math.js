import katex from 'katex';

const badMath = `a&b`; // Invalid directly in math mode

try {
  console.log("TESTING BAD MATH WITH throwOnError: false:");
  const html = katex.renderToString(badMath, { displayMode: true, throwOnError: false, errorColor: '#cc0000' });
  console.log("SUCCESS!", html.slice(0, 150));
} catch (err) {
  console.error("FAILED WITH ERROR:", err.message);
}
