/* CONTACT EMAIL
 * Single source of truth for the public contact address.
 *
 * TODO: The planned public address is hello@deleonsystems.com.
 * It does not receive mail yet. It must not ship until a live test
 * confirms delivery. Leave CONTACT_EMAIL as an empty string, and do
 * not render that address on any page.
 */
var CONTACT_EMAIL = "";

(function () {
  if (!CONTACT_EMAIL) return;
  var nodes = document.querySelectorAll("[data-contact]");
  for (var i = 0; i < nodes.length; i++) {
    var link = document.createElement("a");
    link.className = "contact-link";
    link.href = "mailto:" + CONTACT_EMAIL;
    link.textContent = CONTACT_EMAIL;
    nodes[i].replaceWith(link);
  }
})();
