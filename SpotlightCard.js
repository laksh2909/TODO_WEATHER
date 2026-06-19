import './SpotlightCard.css';

/**
 * Initializes cursor spotlight hover effects on card-spotlight elements
 */
export default function initSpotlightCards() {
  const cards = document.querySelectorAll('.card-spotlight');
  cards.forEach(card => {
    const spotlightColor = card.getAttribute('data-spotlight-color') || 'rgba(255, 255, 255, 0.25)';
    
    // Set initial custom property values
    card.style.setProperty('--mouse-x', '50%');
    card.style.setProperty('--mouse-y', '50%');
    card.style.setProperty('--spotlight-color', spotlightColor);

    card.addEventListener('mousemove', e => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      card.style.setProperty('--mouse-x', `${x}px`);
      card.style.setProperty('--mouse-y', `${y}px`);
      card.style.setProperty('--spotlight-color', spotlightColor);
    });
  });
}
