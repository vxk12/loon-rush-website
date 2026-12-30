// The contact form sends in the background; if that fails, it points to the email address.
document.querySelectorAll(".contact").forEach(function (form) {
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var button = form.querySelector("button"), answer = form.querySelector(".answer");
    button.disabled = true;
    answer.textContent = "";
    fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    }).then(function (r) {
      if (!r.ok) throw r.status;
      form.reset();
      answer.textContent = form.dataset.sent;
    }).catch(function () {
      // What was typed stays in the form.
      answer.textContent = form.dataset.failed;
    }).finally(function () { button.disabled = false; });
  });
});
