# ---- build ----
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests

# ---- run ----
# Versi Java dikunci: koneksi SSL ke Supabase pooler sudah teruji dengan 17.0.15
FROM eclipse-temurin:17.0.15_6-jre
WORKDIR /app
COPY --from=build /app/target/app.jar app.jar
# Render free punya RAM 512 MB, batasi heap supaya tidak kehabisan memori.
# jdk.tls.namedGroups: pakai kurva TLS standar supaya handshake ke Supabase pooler tidak ditolak.
ENV JAVA_OPTS="-XX:MaxRAMPercentage=70 -XX:+UseSerialGC -Xss512k -Djdk.tls.namedGroups=x25519,secp256r1,secp384r1"
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
