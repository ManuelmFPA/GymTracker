# --- Etapa 1: compilar con Maven ---
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
# Descarga las dependencias primero (se cachea si no cambia el pom.xml)
RUN mvn dependency:go-offline -B
COPY src ./src
RUN mvn clean package -DskipTests -B

# --- Etapa 2: imagen final, liviana, solo con el jar ---
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar

# Render asigna el puerto dinámicamente en la variable de entorno PORT
ENV SERVER_PORT=8080
EXPOSE 8080

# Opciones para arrancar más rápido con la poca CPU del plan gratis de Render:
# compilador JIT sencillo, recolector de basura serial y memoria ajustada al contenedor.
# Hora de Colombia: así los días del calendario y las semanas (lunes) cuadran con la del usuario.
ENV TZ=America/Bogota
ENV JAVA_OPTS="-Duser.timezone=America/Bogota -XX:TieredStopAtLevel=1 -XX:+UseSerialGC -XX:MaxRAMPercentage=75 -Xss512k"

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -Dserver.port=${PORT:-8080} -jar app.jar"]
