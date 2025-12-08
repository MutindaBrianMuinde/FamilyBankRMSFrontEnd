# Backend Migration Checklist

## 📋 Overview
This checklist tracks the migration of XML parsing functionality from frontend to backend.

**Frontend Status**: ✅ COMPLETE  
**Backend Status**: ⏳ PENDING  
**Target Completion**: TBD

---

## Phase 1: Database Schema Updates

### Tables to Modify

#### `file_type` Table
- [ ] Add `record_path VARCHAR(500)` column
- [ ] Add `xml_namespace VARCHAR(500)` column  
- [ ] Add `use_namespace BOOLEAN DEFAULT false` column
- [ ] Create migration script
- [ ] Test migration on dev database
- [ ] Update entity class `FileType.java`

```sql
ALTER TABLE file_type 
ADD COLUMN record_path VARCHAR(500),
ADD COLUMN xml_namespace VARCHAR(500),
ADD COLUMN use_namespace BOOLEAN DEFAULT false;
```

#### `column_mapping` Table
- [ ] Add `xml_path VARCHAR(500)` column
- [ ] Add `extraction_type VARCHAR(20)` column (element/attribute/mixed)
- [ ] Add `attribute_name VARCHAR(100)` column
- [ ] Add `default_value VARCHAR(255)` column
- [ ] Create migration script
- [ ] Test migration on dev database
- [ ] Update entity class `ColumnMapping.java`

```sql
ALTER TABLE column_mapping 
ADD COLUMN xml_path VARCHAR(500),
ADD COLUMN extraction_type VARCHAR(20),
ADD COLUMN attribute_name VARCHAR(100),
ADD COLUMN default_value VARCHAR(255);
```

---

## Phase 2: Core XML Parser Service

### Create XMLParserService.java

- [ ] Create service class
- [ ] Add namespace-aware document builder
- [ ] Implement `parseXMLStructure()` method
- [ ] Implement `navigateToRecordPath()` method
- [ ] Implement `getElementByPath()` helper
- [ ] Implement `extractElementValue()` method
- [ ] Implement `extractAttributeValue()` method
- [ ] Add error handling
- [ ] Add logging
- [ ] Write unit tests

```java
@Service
public class XMLParserService {
    
    public Document parseXML(InputStream xmlStream, boolean namespaceAware) 
        throws ParserConfigurationException, SAXException, IOException {
        // Implementation
    }
    
    public Element navigateToRecordPath(Document doc, String recordPath) {
        // Implementation
    }
    
    public String getElementByPath(Element root, String path) {
        // Implementation
    }
    
    public String extractValue(Element element, ColumnMapping mapping) {
        // Implementation based on extraction type
    }
}
```

---

## Phase 3: Reader Service Integration

### Update MTReaderService or Create XMLReaderService

- [ ] Create/update service method signature
- [ ] Integrate XMLParserService
- [ ] Implement record iteration
- [ ] Map extracted values to transaction objects
- [ ] Handle transaction type detection (CRDT/DBIT)
- [ ] Add balance extraction logic
- [ ] Handle exceptions and errors
- [ ] Add performance logging
- [ ] Write integration tests

```java
public class XMLReaderService {
    
    @Autowired
    private XMLParserService xmlParser;
    
    public List<ProcessedNostroTransaction> readXML(
        InputStream xmlStream,
        FileTypeConfiguration config,
        List<ColumnMapping> mappings
    ) throws Exception {
        
        // 1. Parse XML document
        Document doc = xmlParser.parseXML(xmlStream, config.isUseNamespace());
        
        // 2. Navigate to record path
        String recordPath = config.getRecordPath();
        Element recordContainer = xmlParser.navigateToRecordPath(doc, recordPath);
        
        // 3. Get all transaction records
        String recordTagName = getLastPathSegment(recordPath);
        NodeList records = recordContainer.getElementsByTagName(recordTagName);
        
        // 4. Extract each transaction
        List<ProcessedNostroTransaction> transactions = new ArrayList<>();
        for (int i = 0; i < records.getLength(); i++) {
            Element recordElement = (Element) records.item(i);
            ProcessedNostroTransaction txn = new ProcessedNostroTransaction();
            
            // 5. Map each column
            for (ColumnMapping mapping : mappings) {
                String value = xmlParser.extractValue(recordElement, mapping);
                setFieldValue(txn, mapping.getColName(), value);
            }
            
            // 6. Detect transaction type
            detectTransactionType(txn);
            
            transactions.add(txn);
        }
        
        return transactions;
    }
}
```

---

## Phase 4: Controller Updates

### FileReaderConfigurationController

- [ ] Update `createConfiguration` endpoint
- [ ] Update `updateConfiguration` endpoint
- [ ] Update `previewConfig` endpoint for XML
- [ ] Add XML validation
- [ ] Handle recordPath validation
- [ ] Update response DTOs
- [ ] Test all endpoints
- [ ] Update API documentation

```java
@PostMapping("/configurations")
public ResponseEntity<ConfigurationDTO> createConfiguration(
    @RequestBody ConfigurationRequest request
) {
    // Validate XML-specific fields
    if ("xml".equals(request.getParsingMethod())) {
        validateXMLConfiguration(request);
    }
    
    // Save configuration
    Configuration config = configService.create(request);
    
    return ResponseEntity.ok(toDTO(config));
}

@PostMapping("/configurations/preview")
public ResponseEntity<PreviewResponse> previewConfiguration(
    @RequestBody ConfigurationRequest request,
    @RequestParam String reconDate
) {
    if ("xml".equals(request.getParsingMethod())) {
        return xmlReaderService.preview(request, reconDate);
    }
    // ... existing logic
}
```

---

## Phase 5: Entity & DTO Updates

### Entity Classes

- [ ] Update `FileType.java` entity
  ```java
  private String recordPath;
  private String xmlNamespace;
  private boolean useNamespace;
  ```

- [ ] Update `ColumnMapping.java` entity
  ```java
  private String xmlPath;
  private String extractionType;
  private String attributeName;
  private String defaultValue;
  ```

- [ ] Add JPA annotations
- [ ] Add getters/setters
- [ ] Update equals/hashCode if needed
- [ ] Update toString() methods

### DTO Classes

- [ ] Create/Update `FileTypeDTO.java`
- [ ] Create/Update `ColumnMappingDTO.java`
- [ ] Create `XMLConfigurationDTO.java`
- [ ] Add validation annotations
- [ ] Add API documentation annotations
- [ ] Update mappers

---

## Phase 6: Validation Layer

### Create XMLConfigurationValidator

- [ ] Validate recordPath format
- [ ] Validate xmlPath format
- [ ] Validate extraction types
- [ ] Check mandatory fields
- [ ] Validate namespace URIs
- [ ] Add custom error messages
- [ ] Write validator tests

```java
@Component
public class XMLConfigurationValidator {
    
    public void validate(ConfigurationRequest request) 
        throws ValidationException {
        
        if (request.getRecordPath() == null || request.getRecordPath().isEmpty()) {
            throw new ValidationException("Record path is required for XML parsing");
        }
        
        if (!isValidXPath(request.getRecordPath())) {
            throw new ValidationException("Invalid record path format");
        }
        
        for (ColumnMapping mapping : request.getColumnMappings()) {
            validateColumnMapping(mapping);
        }
    }
}
```

---

## Phase 7: Testing

### Unit Tests

- [ ] XMLParserService tests
  - [ ] Test namespace-aware parsing
  - [ ] Test path navigation
  - [ ] Test element extraction
  - [ ] Test attribute extraction
  - [ ] Test error handling

- [ ] XMLReaderService tests
  - [ ] Test transaction extraction
  - [ ] Test type detection
  - [ ] Test balance extraction
  - [ ] Test error scenarios

- [ ] Validator tests
  - [ ] Test valid configurations
  - [ ] Test invalid configurations
  - [ ] Test edge cases

### Integration Tests

- [ ] End-to-end configuration flow
  - [ ] Create XML configuration
  - [ ] Save to database
  - [ ] Load configuration
  - [ ] Process XML file
  - [ ] Verify extracted data

- [ ] Test with real SWIFT files
  - [ ] MT940 format
  - [ ] MT950 format
  - [ ] Edge cases (empty files, malformed XML)

### Performance Tests

- [ ] Large file handling (1000+ transactions)
- [ ] Memory usage profiling
- [ ] Response time benchmarks
- [ ] Concurrent request handling

---

## Phase 8: Documentation

### Code Documentation

- [ ] JavaDoc for XMLParserService
- [ ] JavaDoc for XMLReaderService
- [ ] JavaDoc for validators
- [ ] Inline comments for complex logic

### API Documentation

- [ ] Swagger/OpenAPI annotations
- [ ] Request/response examples
- [ ] Error response documentation
- [ ] Update Postman collection

### User Documentation

- [ ] XML configuration guide
- [ ] SWIFT MT940 setup guide
- [ ] Troubleshooting guide
- [ ] Migration guide from old system

---

## Phase 9: Deployment

### Pre-Deployment

- [ ] Code review completed
- [ ] All tests passing
- [ ] Performance benchmarks met
- [ ] Security review completed
- [ ] Database migration scripts ready

### Deployment Steps

- [ ] Run database migrations on staging
- [ ] Deploy backend to staging
- [ ] Run smoke tests
- [ ] Deploy to production (off-peak hours)
- [ ] Monitor logs for errors
- [ ] Verify production functionality

### Post-Deployment

- [ ] Monitor error rates
- [ ] Check performance metrics
- [ ] Gather user feedback
- [ ] Document any issues
- [ ] Plan hotfix if needed

---

## Phase 10: Monitoring & Optimization

### Monitoring

- [ ] Set up logging for XML parsing
- [ ] Add metrics for parse times
- [ ] Monitor memory usage
- [ ] Track error rates
- [ ] Set up alerts for failures

### Optimization

- [ ] Profile slow operations
- [ ] Optimize path navigation
- [ ] Add caching where appropriate
- [ ] Consider streaming parser for large files
- [ ] Implement parallel processing if needed

---

## Sample Implementation Code

### XMLParserService.java

```java
package com.example.gfr.service;

import org.springframework.stereotype.Service;
import org.w3c.dom.*;
import javax.xml.parsers.*;
import java.io.InputStream;

@Service
public class XMLParserService {
    
    private final Logger log = LoggerFactory.getLogger(XMLParserService.class);
    
    public Document parseXML(InputStream xmlStream, boolean namespaceAware) 
        throws ParserConfigurationException, SAXException, IOException {
        
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setNamespaceAware(namespaceAware);
        DocumentBuilder builder = factory.newDocumentBuilder();
        return builder.parse(xmlStream);
    }
    
    public Element navigateToRecordPath(Document doc, String recordPath) 
        throws XPathException {
        
        String[] pathParts = recordPath.split("\\.");
        Element current = doc.getDocumentElement();
        
        // Navigate through path segments
        for (int i = 1; i < pathParts.length - 1; i++) {
            String tagName = pathParts[i];
            NodeList nodes = current.getElementsByTagName(tagName);
            
            if (nodes.getLength() == 0) {
                // Try without namespace prefix
                String localName = tagName.contains(":") ? 
                    tagName.split(":")[1] : tagName;
                nodes = current.getElementsByTagName(localName);
            }
            
            if (nodes.getLength() > 0) {
                current = (Element) nodes.item(0);
            } else {
                throw new XPathException("Path not found: " + tagName);
            }
        }
        
        return current;
    }
    
    public String extractValue(Element element, ColumnMapping mapping) {
        try {
            if ("attribute".equals(mapping.getExtractionType())) {
                return extractAttributeValue(element, mapping.getXmlPath());
            } else if ("element".equals(mapping.getExtractionType())) {
                return extractElementValue(element, mapping.getXmlPath());
            } else {
                // Mixed: try element first, fallback to attribute
                String value = extractElementValue(element, mapping.getXmlPath());
                if (value == null || value.isEmpty()) {
                    value = extractAttributeValue(element, mapping.getXmlPath());
                }
                return value;
            }
        } catch (Exception e) {
            log.warn("Failed to extract value for {}: {}", 
                mapping.getColName(), e.getMessage());
            return mapping.getDefaultValue();
        }
    }
    
    private String extractElementValue(Element root, String path) {
        Element target = getElementByPath(root, path);
        return target != null ? target.getTextContent().trim() : null;
    }
    
    private String extractAttributeValue(Element root, String path) {
        if (!path.contains("@")) {
            return null;
        }
        
        String[] parts = path.split("@");
        Element target = parts[0].isEmpty() ? root : 
            getElementByPath(root, parts[0]);
            
        if (target != null) {
            String attrName = parts[1];
            String value = target.getAttribute(attrName);
            
            // Try without namespace prefix if not found
            if (value.isEmpty() && attrName.contains(":")) {
                value = target.getAttribute(attrName.split(":")[1]);
            }
            
            return value.isEmpty() ? null : value;
        }
        
        return null;
    }
    
    private Element getElementByPath(Element root, String path) {
        String[] parts = path.split("\\.");
        Element current = root;
        
        for (String tagName : parts) {
            NodeList nodes = current.getElementsByTagName(tagName);
            
            if (nodes.getLength() == 0 && tagName.contains(":")) {
                // Try without namespace prefix
                nodes = current.getElementsByTagName(tagName.split(":")[1]);
            }
            
            if (nodes.getLength() > 0) {
                current = (Element) nodes.item(0);
            } else {
                return null;
            }
        }
        
        return current;
    }
}
```

---

## Timeline Estimate

| Phase | Estimated Duration | Dependencies |
|-------|-------------------|--------------|
| Phase 1: DB Schema | 0.5 day | None |
| Phase 2: XML Parser | 1 day | Phase 1 |
| Phase 3: Reader Integration | 1 day | Phase 2 |
| Phase 4: Controller Updates | 0.5 day | Phase 3 |
| Phase 5: Entities/DTOs | 0.5 day | Phase 1 |
| Phase 6: Validation | 0.5 day | Phase 5 |
| Phase 7: Testing | 1 day | All above |
| Phase 8: Documentation | 0.5 day | Phase 7 |
| Phase 9: Deployment | 0.5 day | Phase 8 |
| Phase 10: Monitoring | Ongoing | Phase 9 |

**Total Estimated Time**: 6-7 working days

---

## Risk Mitigation

### Potential Risks

1. **Performance Issues**
   - Large XML files (10MB+)
   - Many nested levels
   - **Mitigation**: Streaming parser, pagination

2. **Memory Constraints**
   - DOM parser loads entire document
   - **Mitigation**: SAX parser for large files

3. **Namespace Complexity**
   - Multiple namespaces in one document
   - **Mitigation**: Namespace resolver, local name matching

4. **Data Quality**
   - Malformed XML from external sources
   - **Mitigation**: Robust error handling, validation

---

## Success Criteria

- [ ] All existing tests still pass
- [ ] New XML tests have >90% coverage
- [ ] Can parse sample SWIFT MT940 file
- [ ] Preview shows correct data
- [ ] Save/load configuration works
- [ ] Edit mode preserves XML settings
- [ ] Performance: Parse 1000 transactions in <5 seconds
- [ ] No memory leaks detected
- [ ] Error handling covers all edge cases
- [ ] Documentation complete and accurate

---

## Rollback Plan

If issues arise post-deployment:

1. **Immediate Actions**
   - Revert database migrations
   - Deploy previous backend version
   - Disable XML parsing option in UI

2. **Investigation**
   - Collect error logs
   - Identify root cause
   - Document issues

3. **Fix & Redeploy**
   - Apply hotfix
   - Test thoroughly
   - Gradual rollout

---

## Contact & Support

**Development Team**: [Your Team Name]  
**Tech Lead**: [Name]  
**Target Start Date**: [TBD]  
**Target Completion**: [TBD]

---

**Document Version**: 1.0  
**Last Updated**: December 8, 2025  
**Status**: Ready for Backend Development
