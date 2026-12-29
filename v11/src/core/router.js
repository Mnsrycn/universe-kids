export class Router {
  constructor(root, onRoute) {
    this.root = root;
    this.onRoute = onRoute;
    this.current = "dashboard";
    this.root.addEventListener("click", event => {
      const button = event.target.closest("[data-route]");
      if (!button) return;
      const route = button.dataset.route;
      if (route) this.navigate(route);
    });
  }
  navigate(route) {
    this.current = route;
    this.onRoute(route);
    this.root.querySelectorAll("[data-route]").forEach(button => {
      button.classList.toggle("active", button.dataset.route === route);
      if (button.dataset.route === route) button.setAttribute("aria-current","page");
      else button.removeAttribute("aria-current");
    });
  }
}
