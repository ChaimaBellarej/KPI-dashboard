(function createIconService() {
  const icons = Object.freeze({
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="2"></rect><rect x="14" y="3" width="7" height="7" rx="2"></rect><rect x="3" y="14" width="7" height="7" rx="2"></rect><rect x="14" y="14" width="7" height="7" rx="2"></rect>',
    project: '<path d="M3 7.5h7l2 2H21v9.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><path d="M3 11h18"></path>',
    sprint: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7"></path><path d="M20 4v4.7h-4.7"></path><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.3"></path><path d="M4 20v-4.7h4.7"></path>',
    ticket: '<path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"></path><path d="M9 3v3h6V3M9 11h6M9 15h4"></path>',
    bug: '<path d="M8 9h8v7a4 4 0 0 1-8 0z"></path><path d="M9 9V7a3 3 0 0 1 6 0v2M5 13h3M16 13h3M5 17h3M16 17h3M7 5 5.5 3.5M17 5l1.5-1.5M12 9v11"></path>',
    code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"></path>',
    qa: '<path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6z"></path><path d="m8.5 12 2.2 2.2 4.8-5"></path>',
    github: '<circle cx="6" cy="5" r="2"></circle><circle cx="18" cy="19" r="2"></circle><path d="M6 7v5c0 3 2 5 5 5h5M18 17V7M15 10l3-3 3 3"></path>',
    analysis: '<path d="M4 19V10M10 19V5M16 19v-7M22 19H2"></path><path d="m4 7 5-4 5 5 6-5"></path>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"></path>',
    settings: '<circle cx="12" cy="12" r="3"></circle><path d="M19 13.5v-3l-2-.7-.7-1.6.9-1.9-2.1-2.1-1.9.9-1.7-.7-.7-2h-3l-.7 2-1.6.7-1.9-.9-2.1 2.1.9 1.9-.7 1.7-2 .7v3l2 .7.7 1.6-.9 1.9 2.1 2.1 1.9-.9 1.7.7.7 2h3l.7-2 1.6-.7 1.9.9 2.1-2.1-.9-1.9.7-1.7z"></path>',
    search: '<circle cx="11" cy="11" r="7"></circle><path d="m16 16 5 5"></path>',
    refresh: '<path d="M20 7v5h-5"></path><path d="M19 12a7 7 0 1 1-2-5"></path>',
    chevronDown: '<path d="m7 10 5 5 5-5"></path>',
    velocity: '<path d="M3 17 9 11l4 4 8-9"></path><path d="M15 6h6v6"></path>',
    completion: '<circle cx="12" cy="12" r="9"></circle><path d="m8 12 2.5 2.5L16.5 8"></path>',
    percentage: '<circle cx="8" cy="8" r="2"></circle><circle cx="16" cy="16" r="2"></circle><path d="m17 7-10 10"></path>',
    storyPoints: '<path d="m12 3 9 5-9 5-9-5z"></path><path d="m3 12 9 5 9-5M3 16l9 5 9-5"></path>',
    done: '<circle cx="12" cy="12" r="9"></circle><path d="m8 12 2.5 2.5L16.5 8"></path>',
    blocked: '<path d="M12 3 2.8 20h18.4z"></path><path d="M12 9v4M12 17h.01"></path>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path>',
    clock: '<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>',
    globe: '<circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3c3 3.3 3 14.7 0 18M12 3c-3 3.3-3 14.7 0 18"></path>',
    web: '<rect x="3" y="4" width="18" height="13" rx="2"></rect><path d="M8 21h8M12 17v4"></path>',
    mobile: '<rect x="7" y="2" width="10" height="20" rx="2"></rect><path d="M11 18h2"></path>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.8M16 3.2a4 4 0 0 1 0 7.6"></path>',
    commits: '<circle cx="12" cy="12" r="3"></circle><path d="M3 12h6M15 12h6"></path>',
    pullRequest: '<circle cx="6" cy="5" r="2"></circle><circle cx="6" cy="19" r="2"></circle><circle cx="18" cy="19" r="2"></circle><path d="M6 7v10M18 17V9a4 4 0 0 0-4-4h-3M14 2l-3 3 3 3"></path>',
    quality: '<path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6z"></path><path d="m9 12 2 2 4-4"></path>',
    target: '<circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="5"></circle><circle cx="12" cy="12" r="1"></circle>',
    repository: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"></path><path d="M4 5.5v16M8 7h8"></path>',
    tests: '<path d="M9 3h6M10 3v5l-5 9a2.7 2.7 0 0 0 2.4 4h9.2A2.7 2.7 0 0 0 19 17l-5-9V3"></path><path d="M7.5 15h9"></path>',
    coverage: '<circle cx="12" cy="12" r="9"></circle><path d="M12 12V3a9 9 0 0 1 9 9z"></path>',
    alert: '<path d="M12 3 2.8 20h18.4z"></path><path d="M12 9v4M12 17h.01"></path>',
    info: '<circle cx="12" cy="12" r="9"></circle><path d="M12 11v6M12 7h.01"></path>',
    check: '<path d="m5 12 4 4L19 6"></path>',
    close: '<path d="m7 7 10 10M17 7 7 17"></path>',
    lightbulb: '<path d="M9 18h6M10 22h4"></path><path d="M8 14a7 7 0 1 1 8 0c-1 1-1 2-1 4H9c0-2 0-3-1-4z"></path>',
    arrowRight: '<path d="M5 12h14M14 7l5 5-5 5"></path>',
    arrowLeft: '<path d="M19 12H5M10 7l-5 5 5 5"></path>',
    reset: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.7"></path><path d="M4 4v4.7h4.7"></path>',
    logout: '<path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4"></path><path d="M14 8l4 4-4 4M8 12h10"></path>',
    sparkles: '<path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2zM5 15l.8 2.2L8 18l-2.2.8L5 21l-.8-2.2L2 18l2.2-.8zM19 14l.7 1.8 1.8.7-1.8.7L19 19l-.7-1.8-1.8-.7 1.8-.7z"></path>',
  });

  function render(name, className = '') {
    const content = icons[name] || icons.info;
    const classes = ['app-icon', className].filter(Boolean).join(' ');
    return `<svg class="${classes}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${content}</svg>`;
  }

  function hydrate(root = document) {
    root.querySelectorAll('[data-app-icon]').forEach((element) => {
      element.innerHTML = render(element.dataset.appIcon);
    });
  }

  window.IconService = Object.freeze({ render, hydrate });
  hydrate();
}());
