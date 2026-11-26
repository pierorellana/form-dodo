/* Arranque: inicializa cada módulo, los suscribe al estado y pinta la primera vez.
   Cada módulo expone init() (eventos y referencias al DOM) y render(estado) (idempotente). */
(function (App) {
  'use strict';

  const modules = [App.navigation, App.form, App.gallery, App.summary, App.submission, App.faq];

  modules.forEach((module) => module.init());
  App.store.subscribe((state) => modules.forEach((module) => module.render(state)));
  modules.forEach((module) => module.render(App.store.get()));
})(window.Dodogioo);
