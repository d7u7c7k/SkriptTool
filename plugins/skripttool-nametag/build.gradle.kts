# SkriptTool-NameTag 빌드 설정
#
# 정우님 PC에서 `./gradlew build` 로 jar 를 만들면
# build/libs/SkriptTool-NameTag-<version>.jar 가 생깁니다.
#
# 서버 버전에 맞춰 아래 두 값을 바꿔 빌드하면 됩니다.
#  - paperApi  : 서버의 Paper/Spigot API (예: 1.19.4-R0.1-SNAPSHOT, 1.21.4-R0.1-SNAPSHOT)
#  - skriptApi : 서버에 설치된 Skript 버전 (예: 2.7.3, 2.10.0)
#
# 기본값은 가장 넓게 도는 조합(Paper 1.20.4 API + Skript 2.7.3)입니다.
# 1.19.4 이상에서 쓰는 API(TextDisplay, 스코어보드 팀)만 사용하므로
# 같은 jar 로 1.19.4 ~ 26.x 서버를 함께 커버할 수 있습니다.

plugins {
    java
}

group = "com.skripttool"
version = providers.gradleProperty("pluginVersion").get()
description = "SkriptTool 자체 지원 네임태그 플러그인"

repositories {
    mavenCentral()
    maven("https://repo.papermc.io/repository/maven-public/")
    maven("https://oss.sonatype.org/content/repositories/snapshots/")
    maven("https://jitpack.io")
}

dependencies {
    compileOnly("io.papermc.paper:paper-api:${providers.gradleProperty("paperApi").get()}")
    compileOnly("com.github.SkriptLang:Skript:${providers.gradleProperty("skriptApi").get()}") {
        // Skript 가 끌어오는 서버 구현체까지 받지 않고 API 만 씁니다.
        isTransitive = false
    }
}

java {
    toolchain {
        languageVersion.set(JavaLanguageVersion.of(providers.gradleProperty("javaVersion").get().toInt()))
    }
}

tasks.withType<JavaCompile>().configureEach {
    options.encoding = "UTF-8"
    options.release.set(providers.gradleProperty("javaVersion").get().toInt())
}

tasks.processResources {
    filteringCharset = "UTF-8"
    filesMatching("plugin.yml") {
        expand("version" to project.version)
    }
}

tasks.jar {
    archiveFileName.set("SkriptTool-NameTag-${project.version}.jar")
    manifest {
        attributes(
            "Implementation-Title" to "SkriptTool-NameTag",
            "Implementation-Version" to project.version
        )
    }
}

// `./gradlew build` 결과물 위치를 알려 줍니다.
tasks.register("printJarPath") {
    dependsOn(tasks.jar)
    doLast {
        println("빌드 완료: " + tasks.jar.get().archiveFile.get().asFile.absolutePath)
    }
}
