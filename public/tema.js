// Aplica o tema antes do primeiro desenho, para não piscar.
// Fica em arquivo próprio para a política de segurança (CSP) não precisar liberar scripts dentro da página.
try {
  var t = localStorage.getItem('mu:tema')
  if (t !== 'claro' && t !== 'escuro') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'
  document.documentElement.dataset.tema = t
} catch (e) {}
