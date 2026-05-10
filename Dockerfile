# Dockerfile untuk aplikasi web statis DapurAI
# Menggunakan Nginx sebagai web server ringan

FROM nginx:alpine

# Hapus konfigurasi default Nginx jika ada
RUN rm -f /etc/nginx/conf.d/default.conf

# Salin file statis ke direktori web Nginx
COPY ./index.html /usr/share/nginx/html/index.html
COPY ./css /usr/share/nginx/html/css
COPY ./js /usr/share/nginx/html/js
COPY ./models.json /usr/share/nginx/html/models.json
COPY ./test1.json /usr/share/nginx/html/test1.json
COPY ./test2.json /usr/share/nginx/html/test2.json

# Salin konfigurasi Nginx untuk melayani file statis
COPY ./nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
