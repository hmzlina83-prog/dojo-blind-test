import { mkdir, readFile, writeFile } from "fs/promises";

const openapi = JSON.parse(
  await readFile(new URL("../openapi.json", import.meta.url), "utf-8")
);

const targetDirectory = "src/lib/spotify/model";

async function generateSpotifyClient() {
  console.log("\nLaunched generate-spotify-client script");
  console.log("Generating Spotify client from OpenApi spec file...\n");
  await mkdir(targetDirectory, { recursive: true });

  const schemas = openapi.components.schemas;
  const typesToGenerate = Object.keys(schemas);

  for (const typeName of typesToGenerate) {
    const typeSchema = schemas[typeName];
    await generateType(typeName, typeSchema);
  }
}

async function generateType(typeName, typeSchema) {
  console.log(`Generating type ${typeName}...`);

  const generatedCode = getGeneratedCode(typeName, typeSchema);

  await writeFile(`${targetDirectory}/${typeName}.ts`, generatedCode);
}

function getGeneratedCode(typeName, typeSchema) {
  const importation = new Set();
  const generatedType = getGeneratedType(typeSchema, importation);

  importation.delete(typeName); 

  let imports = "";
  for (const name of importation) {
    imports += `import { ${name} } from "./${name}";\n`;
  }

  return `${imports}\nexport type ${typeName} = ${generatedType};\n`;
}

function getGeneratedType(typeSchema, importation) {
  if (typeSchema.$ref) {
    const refType = typeSchema.$ref.split("/").pop();
    importation.add(refType);
    return refType;
  }

  if (typeSchema.allOf) {
    const types = [];
    for (const schema of typeSchema.allOf) {
      types.push(getGeneratedType(schema, importation));
    }
    return types.join(" & ");
  }

  if (typeSchema.oneOf) {
    const types = [];
    for (const schema of typeSchema.oneOf) {
      types.push(getGeneratedType(schema, importation));
    }
    return "(" + types.join(" | ") + ")";
  }

  if (typeSchema.enum) {
    const values = [];
    for (const value of typeSchema.enum) {
      values.push(JSON.stringify(value));
    }
    return values.join(" | ");
  }

  switch (typeSchema.type) {
    case "number":
      return "number";
    case "integer":
      return "number";
    case "string":
      return "string";
    case "boolean":
      return "boolean";
      case "array": {
        const items = typeSchema.items;
        const itemType = getGeneratedType(items, importation);
        if (items.enum || (items.allOf && items.allOf.length > 1)) {
          return "(" + itemType + ")[]";
        }
        return itemType + "[]";
      }
    case "object":
      if (typeSchema.properties) {
        let result = "{\n";
        for (const name in typeSchema.properties) {
          const type = getGeneratedType(typeSchema.properties[name], importation);
          const isRequired = typeSchema.required && typeSchema.required.includes(name);
          const optional = isRequired ? "" : "?";
          result += `  ${name}${optional}: ${type};\n`;
        }
        result += "}";
        return result;
      }
      return "object";
    default:
      return "";
  }
}

generateSpotifyClient();