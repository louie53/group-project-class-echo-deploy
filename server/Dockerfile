# 1. Base image: use the official lightweight Node.js 18 Alpine image
FROM node:18-alpine

# 2. Set the working directory inside the container
WORKDIR /app

# 3. Copy dependency manifests first to leverage Docker layer caching
COPY package*.json ./

# 4. Install project dependencies
RUN npm install

# 5. Copy all source code into the container's working directory
COPY . .

# 6. Compile TypeScript to JavaScript
RUN npm run build

# 7. Expose the port the app listens on
EXPOSE 5001

# 8. Default command to run when the container starts
CMD ["node", "dist/index.js"]