import { mkdir, readFile, writeFile } from "fs/promises";

const openapi = JSON.parse(
  await readFile(new URL("../openapi.json", import.meta.url), "utf-8")
);

const targetDirectory = "src/lib/spotify/model";

async function generateSpotifyClient() {
  console.log("\nLaunched generate-spotify-client script");
  console.log('Generating Spotify client from OpenApi spec file...\n')
  await mkdir(targetDirectory, { recursive: true }); // Generate target directory

  const schemas = openapi.components.schemas;
  const typesToGenerate = Object.keys(schemas);

  for (const typeName of typesToGenerate) {
    const typeSchema = schemas[typeName];
    generateType(typeName, typeSchema);
  }
}

function generateType(typeName, typeSchema) {  
  console.log(`Generating type ${typeName}...`);

  const generatedCode = getGeneratedCode(typeName, typeSchema);

  writeFile(`${targetDirectory}/${typeName}.ts`, generatedCode);

}

function getGeneratedCode(typeName, typeSchema) {
  const importation = new Set();
  const generatedType = getGeneratedType(typeSchema,importation);
  
  importation.delete(typeName); // un type ne s'importe pas lui-même

  let imports = "";
  for (const name of importation) {
    imports += `import { ${name} } from "./${name}";\n`;
  }
  
  return 'import { ${\n export type ${typeName} = ${generatedType};`;

}


function getGeneratedType(typeSchema, importation) {
  const schemaType = typeSchema.type;
  
  if (typeSchema.$ref) {
    const refType = typeSchema.$ref.split("/").pop();
    importation.add(refType);
    return refType;
  }
  // TO DO: Generate typescript code from schema

  switch (schemaType) {
    case "number":
      return "number"
    case "integer":
      return "integer"
    case "string":
      return "string"
    case "boolean":
      return "boolean"
    case "array":
      return "array"
      case "object":
        if (typeSchema.properties) {
          
          let result = "{\n";
          for (const name in typeSchema.properties) {
            const type = getGeneratedType(typeSchema.properties[name]);
            const isRequired = typeSchema.required && typeSchema.required.includes(name);
          
            let optional;
            if (isRequired) {
              optional = "";
            } else {
              optional = "?";
            }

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