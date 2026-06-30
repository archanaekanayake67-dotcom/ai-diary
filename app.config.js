export default {
  expo: {
    name: "ai-diary",
    slug: "ai-diary",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/1024.png",
    scheme: "aidiary",
    userInterfaceStyle: "automatic",
    newArchEnabled: true,
    ios: {
      supportsTablet: true,
    },
    android: {
      adaptiveIcon: {
        backgroundColor: "#E6F4FE",
        foregroundImage: "./assets/images/1024.png",
        backgroundImage: "./assets/images/1024.png",
        monochromeImage: "./assets/images/1024.png",
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
      package: "com.anonymous.aidiary",
    },
    web: {
      output: "static",
      favicon: "./assets/images/512.png",
    },
    plugins: [

      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/1024.png",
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