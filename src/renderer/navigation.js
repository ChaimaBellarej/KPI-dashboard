const navigationItems = Object.freeze([
  Object.freeze({ id: 'dashboard', label: 'Tableau de bord', icon: 'dashboard', description: 'Vue synthétique du sprint et de la performance de l’équipe' }),
  Object.freeze({ id: 'team', label: 'Équipe', icon: 'users', description: 'Contribution, qualité et capacité de toute l’équipe' }),
  Object.freeze({ id: 'analysis', label: 'Analyse', icon: 'analysis', description: 'Risques, comparaisons et recommandations utiles' }),
  Object.freeze({ id: 'settings', label: 'Paramètres', icon: 'settings', description: 'Seuils de pilotage et préférences des indicateurs' }),
]);

function getNavigationItem(pageId) {
  return navigationItems.find((item) => item.id === pageId) || navigationItems[0];
}

export { getNavigationItem, navigationItems };
