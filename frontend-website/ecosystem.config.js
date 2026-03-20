module.exports = {
  apps: [
    {
      name: "codewebsite",
      cwd: "/root/KHOALUANTOTNGHIEP-2025/codewebsite",
      script: "npm",
      args: "start",
      env: {
        PORT: 3100
      }
    },
    {
      name: "codev2",
      cwd: "/root/KHOALUANTOTNGHIEP-2025/codev2",
      script: "npm",
      args: "start",
      env: {
        PORT: 3000
      }
    }
  ]
};
