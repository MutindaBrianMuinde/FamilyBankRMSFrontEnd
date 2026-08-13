FROM node:20-alpine AS builder
#
WORKDIR /app

COPY package*.json ./
COPY angular.json  ./

RUN npm ci --legacy-peer-deps

# RUN npm install -g @angular/cli@19

COPY . .

RUN npx ng build --configuration production

FROM nginx:alpine AS runner

COPY --from=builder /app/dist/main/browser /usr/share/nginx/html

COPY nginx.conf /etc/nginx/nginx.conf

COPY default.conf /etc/nginx/conf.d/default.conf

COPY angular.conf /etc/nginx/conf.d/angular.conf

EXPOSE 4200

CMD ["nginx", "-g", "daemon off;"]
