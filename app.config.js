export default {
  expo: {
    name: "ai-diary",
    slug: "ai-diary",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/app logo.png",
    scheme: "aidiary",
    userInterfaceStyle: "automatic",
    newArchEnabled: true,
    ios: {
      supportsTablet: true,
    },
    android: {
      adaptiveIcon: {
        backgroundColor: "#E6F4FE",
        foregroundImage: "./assets/images/app logo B.png",
        backgroundImage: "./assets/images/white_512x512.png",
        monochromeImage: "./assets/images/app logo W.png",
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
      package: "com.anonymous.aidiary",
    },
    web: {
      output: "static",
      favicon: "./assets/images/app logo.png",
    },
    plugins: [

      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/app logo.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#ffffff",
          dark: { backgroundColor: "#000000" },
        },
      ],
      "expo-sqlite",
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      backendUrl: "https://ai-diary-backend-jet.vercel.app/",  // 👈 your Vercel URL
      appSecret: "generate one: node -e",  // 👈 same as Vercel APP_SECRET
       eas: {
        projectId: "d3112e53-ae2d-4366-8ed7-1eb9b51219d4"
      }
    },
  },
};