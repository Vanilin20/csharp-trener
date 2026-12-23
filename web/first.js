// Дошка видна ще до того, як приїде сама апка. Для інших екранів чекаємо, щоб вона не блимала.
if (!/^#\/./.test(location.hash)) document.getElementById('home').hidden = false;
