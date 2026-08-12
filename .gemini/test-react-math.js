import React from 'react';
import ReactDOMServer from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

const markdown = `
F. Cases (hay lỗi do “text” trong math)  
$$f(x)=\\begin{cases}
x^2, & x\\ge 0\\\\
-x^2, & x<0
\\end{cases}$$
`;

function App() {
  return React.createElement(
    ReactMarkdown,
    {
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, { throwOnError: false, errorColor: '#cc0000' }]],
    },
    markdown
  );
}

try {
  console.log("RENDERING IN REACT:");
  const html = ReactDOMServer.renderToString(React.createElement(App));
  console.log("SUCCESS RENDERING!");
  console.log(html);
} catch (err) {
  console.error("FAILED RENDERING IN REACT:");
  console.error(err);
}
