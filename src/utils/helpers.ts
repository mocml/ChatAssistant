export const preprocessMath = (text: string): string => {
  if (!text) return '';

  let processed = text;

  // Convert custom <chartjs>...</chartjs> or <chart>...</chart> tags to markdown code blocks
  processed = processed.replace(/<(chartjs|chart)>(.*?)<\/\1>/gs, (_, lang, content) => {
    return `\n\`\`\`${lang}\n${content.trim()}\n\`\`\`\n`;
  });

  processed = processed
    // Replace \[ ... \] with $$ ... $$
    .replace(/\\\[(.*?)\\\]/gs, (_, equation) => `$$\n${equation}\n$$`)
    // Replace \( ... \) with $ ... $
    .replace(/\\\((.*?)\\\)/gs, (_, equation) => `$${equation}$`);

  // Ensure $$ ... $$ blocks have newlines after opening and before closing to prevent remark-math parser confusion
  processed = processed.replace(/\$\$(.*?)\$\$/gs, (_, equation) => {
    return `$$\n${equation.trim()}\n$$`;
  });

  return processed;
};

// Bạn có thể thêm các hàm logic helper dùng chung khác ở đây trong tương lai
