
export const generateAvatar = (name: string): string => {
  const initials = name ? Array.from(name)[0].toUpperCase() : '?';
  // Material Design colors typical for Google products
  const colors = [
    '#d93025', // Red
    '#1967d2', // Blue
    '#188038', // Green
    '#e37400', // Orange
    '#673ab7', // Deep Purple
    '#00796b', // Teal
  ];
  // Deterministic color based on name length
  const color = colors[name.length % colors.length];
  
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <rect width="100" height="100" fill="${color}" />
      <text x="50" y="50" dy=".35em" text-anchor="middle" fill="white" font-family="sans-serif" font-size="45" font-weight="500">${Array.from(initials, letter => '&#' + letter.codePointAt(0) + ';').join('')}</text>
  </svg>
  `;
  
  return `data:image/svg+xml;base64,${btoa(svg)}`;
};
