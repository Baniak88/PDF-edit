// Komunikaty edytora po polsku. Kluczem jest tekst angielski z app.js.
const PL = {
  'Failed to load the WASM engine: ': 'Nie udało się wczytać silnika PDF: ',
  'Nothing to undo': 'Nie ma czego cofnąć',
  'Nothing to redo': 'Nie ma czego ponowić',
  'Undo failed: ': 'Nie udało się cofnąć: ',
  'Selected text copied.': 'Skopiowano zaznaczony tekst.',
  'Block copied — paste to duplicate with styles.':
    'Skopiowano blok. Wklej, aby go powielić razem z formatowaniem.',
  'Block pasted.': 'Wklejono blok.',
  ' selected': ' zaznaczone',
  'Type here': 'Wpisz tekst',
  'Click where the text should go': 'Kliknij miejsce, gdzie ma być tekst',
  'Click any text to change it': 'Kliknij tekst, aby go zmienić',
  'Drag to move': 'Przeciągnij, aby przesunąć',
  'Always available': 'Zawsze dostępne',
  'On this device': 'Na tym urządzeniu',
  'No system fonts available.': 'Brak dostępu do czcionek systemowych.',
  Split: 'Rozdziel',
  'Split into separate lines and columns':
    'Rozdziel na osobne wiersze i kolumny',
  'More options': 'Więcej opcji',
  'This PDF is password-protected.\nEnter the password:':
    'Ten plik PDF jest chroniony hasłem.\nPodaj hasło:',
  'Wrong password. Try again:': 'Błędne hasło. Spróbuj ponownie:',
  'Save failed.': 'Nie udało się zapisać pliku.',
  'Saved ': 'Zapisano ',
  'Drop a PDF file.': 'Upuść plik PDF.',
  'Image replace failed.': 'Nie udało się podmienić obrazu.',
  'This image carries no structure tag.':
    'Ten obraz nie ma znacznika struktury.',
  'Alternate text for this image (screen readers):':
    'Tekst alternatywny obrazu (dla czytników ekranu):',
  'Alt text staged — applies on Save.':
    'Tekst alternatywny zostanie dodany przy zapisie.',
  'Could not export this image.': 'Nie udało się wyeksportować obrazu.',
  'Exported. Edit + save the PNG in any app — changes re-import live.':
    'Wyeksportowano. Zmiany zapisane w pliku PNG wczytają się same.',
  'No text on this page.': 'Na tej stronie nie ma tekstu.',
  'Clipboard permission denied.': 'Brak zgody na dostęp do schowka.',
  'Duplicate currently supports images and text boxes.':
    'Powielać można obrazy i pola tekstowe.',
  "This text block can't be duplicated.":
    'Tego bloku tekstu nie można powielić.',
  'System font access needs Chrome/Edge (Local Font Access API).':
    'Dostęp do czcionek systemowych działa tylko w Chrome i Edge.',
  'Font access denied: ': 'Brak dostępu do czcionek: ',
  'Replaced ': 'Zamieniono: ',
  page: 'strona',
  'Not found': 'Nie znaleziono',
  'Image added': 'Dodano obraz',
  'Drag to rotate': 'Przeciągnij, aby obrócić',
  'Drag to move, double-click to remove':
    'Przeciągnij, aby przesunąć. Kliknij dwukrotnie, aby usunąć',
};

export const tr = (text) =>
  document.documentElement.lang.startsWith('pl') ? (PL[text] ?? text) : text;
