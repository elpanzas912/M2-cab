const DATA_URL = 'https://datawrapper.dwcdn.net/v3gri/8/dataset.csv';

// Novedad: Función para normalizar texto (quitar tildes y a minúsculas)
function removeAccents(str) {
  return str.toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
}

async function fetchAndStoreBarrioPrices() {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) {
      console.error('Error al obtener los datos de precios por barrio.');
      return;
    }
    const csvText = await response.text();
    
    const lines = csvText.trim().split('\n');
    lines.shift(); // Quitamos la cabecera
    
    const prices = {};
    lines.forEach(line => {
      const parts = line.split(',');
      if (parts.length >= 2) {
        // Novedad: Normalizamos el nombre del barrio antes de guardarlo como clave
        const barrio = removeAccents(parts[0].trim());
        const price = parseInt(parts[1].trim(), 10);
        if (barrio && !isNaN(price)) {
          prices[barrio] = price;
        }
      }
    });

    chrome.storage.local.set({ barrioPrices: prices }, () => {
      console.log('Precios por barrio actualizados y guardados (normalizados).', prices);
    });

  } catch (error) {
    console.error('Falló la obtención de precios por barrio:', error);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  fetchAndStoreBarrioPrices();
});