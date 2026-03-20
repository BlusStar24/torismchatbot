module.exports = {
  apps: [
    {
      name: "codewebsite",
      cwd: "/root/KHOALUANTOTNGHIEP-2025/codewebsite",
      script: "node_modules/.bin/next",
      args: "start -p 3100",
      env: {
        NODE_ENV: "production"
      }
    },
    {
      name: "codev2",
      cwd: "/root/KHOALUANTOTNGHIEP-2025/codev2",
      script: "node_modules/.bin/next",
      args: "start -p 3000",
      env: {
        NODE_ENV: "production",
        NEXTAUTH_URL: "https://chatbot.bluestarxc.dpdns.org",
        NEXTAUTH_URL_INTERNAL: "https://chatbot.bluestarxc.dpdns.org",
        NEXTAUTH_BASE_PATH: "/api/auth",
        NEXT_PUBLIC_APP_BASE_PATH: "/",
        NEXT_PUBLIC_API_URL: "https://bluestarxc.dpdns.org/chatbottourism",
        NEXT_PUBLIC_CF_WORKER_URL: "https://toursim.cuongvnabc.workers.dev/ask",
        NEXT_PUBLIC_MCP_API_URL: "https://bluestarxc.dpdns.org/chatbottourism"
      }
    }
  ]
}
