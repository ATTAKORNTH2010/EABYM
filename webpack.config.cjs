const path = require('path');
const { DefinePlugin } = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');

module.exports = (_env, argv) => {
  const isProd = argv.mode === 'production';

  return {
    entry: './src/main.tsx',
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: isProd ? 'assets/[name].[contenthash:8].js' : 'assets/[name].js',
      clean: true,
      publicPath: '/',
    },
    resolve: {
      extensions: ['.tsx', '.ts', '.js', '.jsx'],
    },
    module: {
      rules: [
        {
          test: /\.[jt]sx?$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              presets: [
                ['@babel/preset-env', { targets: { browsers: ['last 2 versions', 'not dead'] } }],
                ['@babel/preset-react', { runtime: 'automatic' }],
                '@babel/preset-typescript',
              ],
            },
          },
        },
        {
          test: /\.css$/,
          use: [
            isProd ? MiniCssExtractPlugin.loader : 'style-loader',
            'css-loader',
            'postcss-loader',
          ],
        },
      ],
    },
    plugins: [
      // The screens that still run on sample data, and the demo accounts, stay out of Production
      new DefinePlugin({
        SAMPLE_SCREENS: JSON.stringify(!isProd || process.env.VERCEL_ENV === 'preview'),
      }),
      new HtmlWebpackPlugin({
        template: './index.html',
        inject: 'body',
      }),
      ...(isProd
        ? [
            new MiniCssExtractPlugin({
              filename: 'assets/[name].[contenthash:8].css',
            }),
          ]
        : []),
      new CopyWebpackPlugin({
        patterns: [{ from: 'public', to: '.', noErrorOnMissing: true }],
      }),
    ],
    devServer: {
      host: '0.0.0.0',
      port: 5173,
      hot: true,
      historyApiFallback: true,
      allowedHosts: 'all',
      client: {
        overlay: true,
      },
      // Vercel runs /api from the api folder. Here it runs inside this server, loaded once.
      setupMiddlewares: (middlewares) => {
        let api;
        middlewares.unshift({
          name: 'api',
          path: '/api',
          middleware: (req, res, next) => {
            api ??= require('tsx/esm/api').tsImport('./server/dev.ts', __filename);
            api.then(({ answer }) => answer(req, res)).catch(next);
          },
        });
        return middlewares;
      },
    },
    optimization: {
      splitChunks: {
        chunks: 'all',
      },
    },
    performance: {
      maxEntrypointSize: 512000,
      maxAssetSize: 512000,
    },
    stats: 'minimal',
  };
};
