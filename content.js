let barrioPrices = {};

chrome.storage.local.get('barrioPrices', (data) => {
  if (data.barrioPrices) {
    barrioPrices = data.barrioPrices;
    run();
  }
});

function removeAccents(str) {
  if (!str) return '';
  return str.toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
}

function parsePrice(priceString) {
  if (!priceString) return null;
  const numberString = priceString.replace(/USD|\$|\./g, '').trim();
  return parseFloat(numberString);
}

function parseArea(areaString) {
  if (!areaString) return null;
  return parseFloat(areaString);
}

function processProperty(element, isListingView) {
  if (element.querySelector('.price-comparison-container')) return;

  // Selectores robustos para los diferentes layouts
  const priceSelector = isListingView ? '[data-qa="POSTING_CARD_PRICE"]' : '.price-value span span, .price-operation';
  const areaFeaturesSelector = isListingView ? '[data-qa="POSTING_CARD_FEATURES"] span' : '.section-icon-features-property li.icon-feature';
  const locationSelector = isListingView ? '[data-qa="POSTING_CARD_LOCATION"]' : '.title-container h2, .section-location-property h4';
  const targetSelector = isListingView ? '[data-qa="POSTING_CARD_PRICE"]' : '.price-value';

  const priceElement = element.querySelector(priceSelector);
  if (!priceElement) return;

  const priceText = priceElement.textContent;
  const currency = priceText.includes('USD') ? 'USD' : '$';
  const price = parsePrice(priceText);
  
  let area = null;
  element.querySelectorAll(areaFeaturesSelector).forEach(el => {
    if (el.textContent.includes('m² tot.')) {
      area = parseArea(el.textContent);
    }
  });

  if (!price || !area || area === 0) return;

  const pricePerSqm = price / area;

  // --- Extracción y Normalización del Barrio ---
  let propertyBarrio = null;
  const locationElement = element.querySelector(locationSelector);
  if (locationElement) {
    const locationParts = locationElement.textContent.split(',');
    if (locationParts.length > 1) {
      const rawBarrio = locationParts[locationParts.length - 2].trim();
      propertyBarrio = removeAccents(rawBarrio);
    }
  }

  // --- Crear y Mostrar el Contenedor Principal ---
  const container = document.createElement('div');
  container.className = 'price-comparison-container';

  // Mostrar siempre el precio/m² calculado
  const formattedPrice = pricePerSqm.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const calculatedElement = document.createElement('div');
  calculatedElement.className = 'price-per-sqm-display';
  calculatedElement.innerHTML = `<b>${currency} ${formattedPrice}</b> / m²`;
  container.appendChild(calculatedElement);

  // Si tenemos datos del barrio, creamos el "termómetro"
  if (propertyBarrio && barrioPrices[propertyBarrio]) {
    const averagePrice = barrioPrices[propertyBarrio];
    const difference = ((pricePerSqm - averagePrice) / averagePrice) * 100;

    // Capa la diferencia a +/- 50% para que la barra no sea excesivamente larga
    const cappedDifference = Math.max(-50, Math.min(50, difference));
    const isExpensive = difference > 0;
    const colorClass = isExpensive ? 'expensive' : 'cheap';

    // Crear el HTML del termómetro
    const visualHTML = `
      <div class="comparison-title">Comparación vs. Promedio del Barrio</div>
      <div class="comparison-bar-wrapper">
        <span class="bar-label-left">Más Barato</span>
        <div class="bar-background">
          <div class="bar-center-line"></div>
          <div class="bar-fill ${colorClass}" style="${isExpensive ? `left: 50%; width: ${cappedDifference}%` : `left: ${50 + cappedDifference}%; width: ${Math.abs(cappedDifference)}%`}"></div>
          <div class="bar-caret ${colorClass}" style="left: ${50 + cappedDifference}%;"></div>
        </div>
        <span class="bar-label-right">Más Caro</span>
      </div>
      <div class="price-difference-text ${colorClass}">
        Está un <strong>${Math.abs(difference.toFixed(0))}% ${isExpensive ? 'más caro' : 'más barato'}</strong> que el promedio.
      </div>
    `;
    const visualWrapper = document.createElement('div');
    visualWrapper.innerHTML = visualHTML;
    container.appendChild(visualWrapper);
  }

  // Insertar en la página
  const targetElement = element.querySelector(targetSelector);
  if (targetElement) {
      const parentTarget = isListingView ? targetElement.parentElement : targetElement;
      parentTarget.insertAdjacentElement('afterend', container);
  }
}

function run() {
  document.querySelectorAll('[data-qa="posting PROPERTY"]').forEach(card => processProperty(card, true));
  if (document.querySelector('.price-operation') || document.querySelector('.price-container-property')) {
    processProperty(document, false);
  }
}

const observer = new MutationObserver(() => {
  clearTimeout(observer.debounce);
  observer.debounce = setTimeout(run, 200);
});

observer.observe(document.body, { childList: true, subtree: true });
setTimeout(run, 500);