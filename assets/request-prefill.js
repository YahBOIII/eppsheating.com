// Landing links may suggest a service and city. Never infer a state or ZIP
// from the city; saved browser addresses and customer input are authoritative.
export function applyRequestPrefill(form, search) {
  const params = new URLSearchParams(search);
  const city = form.querySelector("#city");
  const service = form.querySelector("#service");
  const requestedCity = params.get("city");
  const requestedService = params.get("service");
  if (city && !city.value && requestedCity && requestedCity.length <= 100 && /^[\p{L}\p{N} .'-]+$/u.test(requestedCity)) {
    city.value = requestedCity;
  }
  if (service && requestedService && Array.from(service.options).some(option => option.value === requestedService)) {
    service.value = requestedService;
  }
}
