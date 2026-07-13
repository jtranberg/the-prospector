/**
 * Product Access Utility
 *
 * Centralized permission helpers for App Intelligence products.
 *
 * ADMIN users automatically have access to every product.
 *
 * Supported products:
 * - hockey
 * - football
 * - soccer
 * - baseball
 * - basketball
 */

export function isAdmin(user) {
  return user?.platformRole === "ADMIN";
}

export function hasProductAccess(user, product) {
  if (!user) {
    return false;
  }

  // Platform administrators always have access
  if (isAdmin(user)) {
    return true;
  }

  return user?.products?.[product]?.active === true;
}

export function hasAnyProductAccess(user) {
  if (!user) {
    return false;
  }

  if (isAdmin(user)) {
    return true;
  }

  return Object.values(user.products ?? {}).some(
    (product) => product?.active === true
  );
}

export function getAccessibleProducts(user) {
  if (!user) {
    return [];
  }

  // Admin sees every product
  if (isAdmin(user)) {
    return [
      "hockey",
      "football",
      "soccer",
      "baseball",
      "basketball",
    ];
  }

  return Object.entries(user.products ?? {})
    .filter(([, value]) => value?.active)
    .map(([key]) => key);
}