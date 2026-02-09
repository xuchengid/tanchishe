import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 禁用 Turbopack，使用传统 Next.js 构建
  turbo: undefined,
  
  // 恢复正常的配置
  reactStrictMode: false,
};

export default nextConfig;
