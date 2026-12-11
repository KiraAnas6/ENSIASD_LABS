


function setTheme(theme = "light") {
    window.localStorage.setItem("theme" , theme )
}
function getTheme() {
    return window.localStorage.getItem("theme")
}


export { setTheme , getTheme }


