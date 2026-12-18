/* Hell/Dunkel sofort setzen, bevor etwas gezeichnet wird (verhindert Aufblitzen beim Laden). */
try{document.documentElement.dataset.theme=localStorage.getItem('cncos_theme')||'light'}catch(e){}
