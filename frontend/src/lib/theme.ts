export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "giftopia.theme";

export const THEME_COLORS: Record<Theme, string> = {
  light: "#faf6f1",
  dark: "#171210",
};

export const THEME_SCRIPT = `(function(){try{var s=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var d=s==="dark"||(s!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);var c=d?${JSON.stringify(THEME_COLORS.dark)}:${JSON.stringify(THEME_COLORS.light)};var m=document.querySelector('meta[name="theme-color"]');if(m){m.setAttribute("content",c);}else{document.addEventListener("DOMContentLoaded",function(){var n=document.querySelector('meta[name="theme-color"]');if(n)n.setAttribute("content",c);},{once:true});}}catch(e){}})();`;
